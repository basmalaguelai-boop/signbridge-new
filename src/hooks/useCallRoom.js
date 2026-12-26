// Peer-to-peer video with no signalling server: the CallRoom record in the
// database carries the offer, the answer and both sides' ICE candidates, and
// each side polls it every 1.5 seconds.

import { useCallback, useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";

const ICE_SERVERS = [{ urls: ["stun:stun.l.google.com:19302", "stun:global.stun.twilio.com:3478"] }];
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const POLL_MS = 1500;

const makeCode = () =>
  Array.from({ length: 6 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join("");

const parseList = (value) => {
  try {
    const parsed = JSON.parse(value || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

function cameraMessage(error) {
  if (error?.name === "NotAllowedError") {
    return "Camera and microphone are blocked. Allow them from the icon in the address bar, then try again.";
  }
  if (error?.name === "NotFoundError") return "No camera was found on this device.";
  if (error?.name === "NotReadableError") return "Another app is using the camera. Close it and try again.";
  return error?.message || "The camera could not be started.";
}

export default function useCallRoom(mode = null) {
  const [code, setCode] = useState("");
  const [role, setRole] = useState(null); // "host" | "guest"
  const [peerMode, setPeerMode] = useState(null); // "deaf" | "hearing"
  const [peerPresent, setPeerPresent] = useState(null); // true = still in the room
  const [peerWasHere, setPeerWasHere] = useState(false); // they joined at least once
  const [status, setStatus] = useState("idle"); // idle | waiting | connecting | connected | ended | error
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const peerRef = useRef(null);
  const roleRef = useRef(null);
  const roomIdRef = useRef(null);
  const localStreamRef = useRef(null);
  const hostIceRef = useRef([]);
  const guestIceRef = useRef([]);
  const publishedHostRef = useRef(0);
  const publishedGuestRef = useRef(0);
  const appliedHostRef = useRef(0);
  const appliedGuestRef = useRef(0);
  const answerSetRef = useRef(false);
  const seenWrittenRef = useRef(0);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const ensureCamera = useCallback(async () => {
    if (localStreamRef.current) return localStreamRef.current;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("This browser cannot open a camera. Use Chrome or Edge on a device with a camera.");
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: true,
    });
    localStreamRef.current = stream;
    setLocalStream(stream);
    return stream;
  }, []);

  const createPeer = useCallback((peerRole, stream) => {
    const peer = new RTCPeerConnection({ iceServers: ICE_SERVERS });

    peer.ontrack = (event) => {
      setRemoteStream(event.streams[0] || new MediaStream([event.track]));
    };

    peer.onicecandidate = (event) => {
      if (!event.candidate) return;
      const entry = event.candidate.toJSON();
      if (peerRole === "host") hostIceRef.current.push(entry);
      else guestIceRef.current.push(entry);
    };

    peer.onconnectionstatechange = () => {
      if (peer.connectionState === "connected") setStatus("connected");
      else if (peer.connectionState === "failed") {
        setStatus("error");
        setError("The connection failed. Some networks need a relay (TURN) server, which this build does not have.");
      } else if (peer.connectionState === "disconnected") setStatus("connecting");
    };

    stream.getTracks().forEach((track) => peer.addTrack(track, stream));
    peerRef.current = peer;
    return peer;
  }, []);

  const resetCall = useCallback(async () => {
    if (peerRef.current) {
      peerRef.current.close();
      peerRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    setLocalStream(null);
    setRemoteStream(null);

    if (roomIdRef.current) {
      const roomId = roomIdRef.current;
      try {
        await base44.entities.CallRoom.update(roomId, { status: "ended" });
      } catch {
        /* the room may already be gone */
      }
    }

    roomIdRef.current = null;
    roleRef.current = null;
    hostIceRef.current = [];
    guestIceRef.current = [];
    publishedHostRef.current = 0;
    publishedGuestRef.current = 0;
    appliedHostRef.current = 0;
    appliedGuestRef.current = 0;
    answerSetRef.current = false;

    seenWrittenRef.current = 0;
    setPeerMode(null);
    setPeerPresent(null);
    setPeerWasHere(false);
    setRole(null);
    setCode("");
    setStatus("idle");
  }, []);

  const startCamera = useCallback(async () => {
    setError("");
    try {
      await ensureCamera();
      setStatus((current) => (current === "idle" ? "camera" : current));
    } catch (cameraError) {
      setStatus("error");
      setError(cameraMessage(cameraError));
    }
  }, [ensureCamera]);

  const createCall = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const stream = await ensureCamera();

      let room = null;
      for (let attempt = 0; attempt < 5 && !room; attempt += 1) {
        const candidate = makeCode();
        const existing = await base44.entities.CallRoom.filter({ code: candidate }, { limit: 1 });
        if (existing.items.length > 0) continue;
        room = await base44.entities.CallRoom.create({
          code: candidate,
          hostName: "",
          offer: "",
          answer: "",
          iceHost: "[]",
          iceGuest: "[]",
          hostMode: modeRef.current || "",
          hostSeen: new Date().toISOString(),
          status: "waiting",
        });
      }
      if (!room) throw new Error("No free room code was found. Try again.");

      roomIdRef.current = room.id;
      roleRef.current = "host";
      setRole("host");
      setCode(room.code);

      const peer = createPeer("host", stream);
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      await base44.entities.CallRoom.update(room.id, {
        offer: JSON.stringify(peer.localDescription),
        status: "waiting",
      });
      setStatus("waiting");
    } catch (callError) {
      setStatus("error");
      setError(cameraMessage(callError));
    } finally {
      setBusy(false);
    }
  }, [createPeer, ensureCamera]);

  const joinCall = useCallback(
    async (input) => {
      const wanted = (input || "").trim().toUpperCase();
      if (wanted.length !== 6) {
        setStatus("error");
        setError("A room code is six characters.");
        return;
      }

      setBusy(true);
      setError("");
      try {
        let room = null;
        let seen = false;
        for (let attempt = 0; attempt < 6 && !room; attempt += 1) {
          const found = await base44.entities.CallRoom.filter({ code: wanted }, { limit: 1 });
          const candidate = found.items[0];
          if (!candidate) break;
          seen = true;
          if (candidate.offer) {
            room = candidate;
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }

        if (!room) {
          throw new Error(
            seen
              ? "That room exists but the host is still setting it up. Try again in a moment."
              : "No call found with that code. Check it with the person who made the call.",
          );
        }
        if (room.status === "ended") throw new Error("That call has ended.");
        if (room.answer) throw new Error("That call already has two people in it.");

        const stream = await ensureCamera();

        roomIdRef.current = room.id;
        roleRef.current = "guest";
        setRole("guest");
        setCode(room.code);

        const peer = createPeer("guest", stream);
        await peer.setRemoteDescription(JSON.parse(room.offer));
        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);
        await base44.entities.CallRoom.update(room.id, {
          answer: JSON.stringify(peer.localDescription),
          iceGuest: "[]",
          guestMode: modeRef.current || "",
          guestSeen: new Date().toISOString(),
          status: "connecting",
        });
        setStatus("connecting");
      } catch (joinError) {
        setStatus("error");
        setError(cameraMessage(joinError));
      } finally {
        setBusy(false);
      }
    },
    [createPeer, ensureCamera],
  );

  // Poll the room record: push our ICE candidates, pull theirs, apply the answer.
  useEffect(() => {
    if (!code || !role) return undefined;

    let alive = true;

    const tick = async () => {
      if (!alive || !roomIdRef.current || !peerRef.current) return;

      let room;
      try {
        room = await base44.entities.CallRoom.get(roomIdRef.current);
      } catch {
        return;
      }
      if (!alive || !room) return;

      const peer = peerRef.current;

      // Each side says it is still here, so the other side can tell "they went
      // quiet" from "they left the call".
      const theirMode = role === "host" ? room.guestMode : room.hostMode;
      if (theirMode) setPeerMode(theirMode);

      const theirSeen = role === "host" ? room.guestSeen : room.hostSeen;
      if (theirSeen) setPeerWasHere(true);
      setPeerPresent(Boolean(theirSeen) && Date.now() - new Date(theirSeen).getTime() < 20000);

      if (Date.now() - seenWrittenRef.current > 6000) {
        seenWrittenRef.current = Date.now();
        try {
          await base44.entities.CallRoom.update(room.id, {
            [role === "host" ? "hostSeen" : "guestSeen"]: new Date().toISOString(),
          });
        } catch {
          /* retried on the next tick */
        }
      }

      if (role === "host") {
        if (hostIceRef.current.length !== publishedHostRef.current) {
          publishedHostRef.current = hostIceRef.current.length;
          try {
            await base44.entities.CallRoom.update(room.id, { iceHost: JSON.stringify(hostIceRef.current) });
          } catch {
            /* retried on the next tick */
          }
        }

        if (room.answer && !answerSetRef.current) {
          answerSetRef.current = true;
          try {
            await peer.setRemoteDescription(JSON.parse(room.answer));
            setStatus((current) => (current === "connected" ? current : "connecting"));
          } catch {
            answerSetRef.current = false;
          }
        }

        const guestIce = parseList(room.iceGuest);
        for (; appliedGuestRef.current < guestIce.length; appliedGuestRef.current += 1) {
          try {
            await peer.addIceCandidate(guestIce[appliedGuestRef.current]);
          } catch {
            /* candidate may arrive before the answer */
          }
        }
      } else {
        if (guestIceRef.current.length !== publishedGuestRef.current) {
          publishedGuestRef.current = guestIceRef.current.length;
          try {
            await base44.entities.CallRoom.update(room.id, { iceGuest: JSON.stringify(guestIceRef.current) });
          } catch {
            /* retried on the next tick */
          }
        }

        const hostIce = parseList(room.iceHost);
        for (; appliedHostRef.current < hostIce.length; appliedHostRef.current += 1) {
          try {
            await peer.addIceCandidate(hostIce[appliedHostRef.current]);
          } catch {
            /* candidate may arrive before the offer is applied */
          }
        }

        if (room.status === "ended" && peer.connectionState !== "connected") setStatus("ended");
      }
    };

    tick();
    const interval = setInterval(tick, POLL_MS);
    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, [code, role]);

  useEffect(
    () => () => {
      if (peerRef.current) peerRef.current.close();
      if (localStreamRef.current) localStreamRef.current.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  return {
    code,
    role,
    status,
    busy,
    error,
    localStream,
    remoteStream,
    peerMode,
    peerPresent,
    peerWasHere,
    startCamera,
    createCall,
    joinCall,
    endCall: resetCall,
  };
}