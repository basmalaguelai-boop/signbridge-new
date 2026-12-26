import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Camera,
  Check,
  GraduationCap,
  Hand,
  Link2,
  MessageSquare,
  PhoneOff,
  Plus,
  QrCode,
  Repeat,
  Sparkles,
  Video,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import SelfTile from "@/components/call/SelfTile";
import CaptionStrip from "@/components/call/CaptionStrip";
import CaptionAssistant from "@/components/call/CaptionAssistant";
import TranslationPanel from "@/components/call/TranslationPanel";
import SentenceTranscript from "@/components/call/SentenceTranscript";
import LiveSpelling from "@/components/call/LiveSpelling";
import MeetControl from "@/components/call/MeetControl";
import SigningTile from "@/components/call/SigningTile";
import SidebarFold from "@/components/call/SidebarFold";
import SignTakeCoach from "@/components/coach/SignTakeCoach";
import RoomShare from "@/components/call/RoomShare";
import StageInvite from "@/components/call/StageInvite";
import RoleChoice from "@/components/call/RoleChoice";
import SpeakPanel from "@/components/call/SpeakPanel";
import SignReaderPanel from "@/components/call/SignReaderPanel";
import LetterCalibrate from "@/components/call/LetterCalibrate";
import PeerSignReader from "@/components/call/PeerSignReader";
import StreamStatus from "@/components/call/StreamStatus";
import SayPanel from "@/components/call/SayPanel";
import SpeechToSignPanel from "@/components/sign/SpeechToSignPanel";
import useCallRoom from "@/hooks/useCallRoom";
import useSignRecognition from "@/hooks/useSignRecognition";
import useAslStream from "@/hooks/useAslStream";
import useSignQueue from "@/hooks/useSignQueue";
import useSpellToWords from "@/hooks/useSpellToWords";
import { groupCaptions } from "@/lib/captionGroups";

const STATUS_TEXT = {
  idle: "Not connected",
  camera: "Camera on, no call yet",
  waiting: "Waiting for someone to join",
  connecting: "Connecting…",
  connected: "Connected",
  ended: "Call ended",
  error: "Problem",
};

const SOURCE_LABEL = { sign: "you signed", speech: "they said" };

export default function CallExperience({ initialCode = "", initialRole = null, autoStart = false }) {
  const navigate = useNavigate();
  const [role, setRole] = useState(null);
  const {
    code,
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
    endCall,
  } = useCallRoom(role);

  const selfVideoRef = useRef(null);
  const selfOverlayRef = useRef(null);
  const peerVideoRef = useRef(null);

  const [reading, setReading] = useState(false);
  const [mode, setMode] = useState("signs");
  const [captions, setCaptions] = useState([]);
  const [joinCode, setJoinCode] = useState(initialCode);
  const [autoJoined, setAutoJoined] = useState(false);
  const [autoStarted, setAutoStarted] = useState(false);
  const [incomingSpeech, setIncomingSpeech] = useState(null);
  const [draft, setDraft] = useState("");
  const [speed, setSpeed] = useState(1);
  const [copied, setCopied] = useState(false);
  const [inviteUrl, setInviteUrl] = useState("");
  const [mySpelling, setMySpelling] = useState("");

  const myCaptionIds = useRef(new Set());
  const lastIncomingId = useRef(null);
  const primed = useRef(false);

  const { current: signingWord, enqueue: enqueueWords, finish: finishWord } = useSignQueue(incomingSpeech);

  // Recognised letters collect into words before they leave, so the other side
  // reads "HELLO" instead of "H E L L O".
  const sendMySign = useSpellToWords((word) => pushCaption(word, "sign"), setMySpelling);
  const sendTheirSign = useSpellToWords((word) => pushCaption(word, "sign"));

  // The trained model, when the inference service is connected and serving. It
  // reads a window rather than a single frame, so it carries the dynamic and
  // two-handed signs the bundled model cannot; the bundled model stays as the
  // fallback for when it is not connected.
  const stream = useAslStream({
    active: role === "deaf" && reading && Boolean(localStream),
    dominance: "right",
    onSigns: (signs) => {
      for (const sign of signs) {
        if (sign.gloss) sendMySign(sign.gloss);
      }
    },
  });

  // The side of the call this person is on: the address bar wins, then the
  // choice remembered on this device.
  useEffect(() => {
    if (initialRole === "deaf" || initialRole === "hearing") {
      setRole(initialRole);
      try {
        window.localStorage.setItem("signbridge.role", initialRole);
      } catch {
        /* the choice still holds for this call */
      }
      return;
    }
    try {
      const saved = window.localStorage.getItem("signbridge.role");
      if (saved === "hearing" || saved === "deaf") setRole(saved);
    } catch {
      /* the question is simply asked again */
    }
  }, [initialRole]);

  const chooseRole = (next) => {
    setRole(next);
    try {
      if (next) window.localStorage.setItem("signbridge.role", next);
      else window.localStorage.removeItem("signbridge.role");
    } catch {
      /* the choice still holds for this call */
    }
  };

  useEffect(() => {
    if (selfVideoRef.current && localStream) selfVideoRef.current.srcObject = localStream;
  }, [localStream]);

  useEffect(() => {
    if (peerVideoRef.current && remoteStream) peerVideoRef.current.srcObject = remoteStream;
  }, [remoteStream]);

  useEffect(() => {
    setInviteUrl(code ? `${window.location.origin}/join/${code}` : "");
  }, [code]);

  useEffect(() => {
    if (!initialCode || autoJoined) return;
    setAutoJoined(true);
    setJoinCode(initialCode.toUpperCase());
    joinCall(initialCode);
  }, [initialCode, autoJoined, joinCall]);

  // The landing page already asked "start a call", so the room opens on arrival
  // instead of asking for a second press.
  useEffect(() => {
    if (!autoStart || initialCode || autoStarted) return;
    setAutoStarted(true);
    createCall();
  }, [autoStart, initialCode, autoStarted, createCall]);

  useEffect(() => {
    if (!localStream && reading) setReading(false);
  }, [localStream, reading]);

  // Reading hands is the signing side's job; leaving that side stops the camera model.
  useEffect(() => {
    if (role !== "deaf" && reading) setReading(false);
  }, [role, reading]);

  // The signing side does not have to hunt for a button: the camera reader comes
  // up with the camera. Stopping it by hand keeps it stopped.
  const autoRead = useRef(false);
  useEffect(() => {
    if (autoRead.current || role !== "deaf" || !localStream) return;
    autoRead.current = true;
    setReading(true);
  }, [role, localStream]);

  const pushCaption = useCallback(
    async (text, source) => {
      const clean = (text || "").trim();
      if (!clean) return;

      const entry = { id: `local-${Date.now()}`, text: clean, source, createdAt: new Date().toISOString() };
      setCaptions((previous) => [...previous, entry].slice(-8));
      if (!code) return;

      try {
        const record = await base44.entities.Caption.create({
          roomCode: code,
          text: clean,
          source,
          createdAt: entry.createdAt,
        });
        myCaptionIds.current.add(record.id);
        setCaptions((previous) =>
          previous.map((line) =>
            line.id === entry.id
              ? { id: record.id, text: record.text, source: record.source, createdAt: record.createdAt || entry.createdAt }
              : line,
          ),
        );
      } catch {
        /* the line stays on this screen, the other side may miss it */
      }
    },
    [code],
  );

  useEffect(() => {
    if (!code) return undefined;

    let alive = true;

    const load = async () => {
      let page;
      try {
        page = await base44.entities.Caption.filter({ roomCode: code }, { sort: "created_date", limit: 12 });
      } catch {
        return;
      }
      if (!alive) return;

      // Speech the other person produced is signed here, on this side.
      const remoteSpeech = page.items.filter(
        (item) => item.source === "speech" && !myCaptionIds.current.has(item.id),
      );
      const newest = remoteSpeech[remoteSpeech.length - 1];
      if (newest && newest.id !== lastIncomingId.current) {
        lastIncomingId.current = newest.id;
        if (primed.current) setIncomingSpeech({ text: newest.text, at: Date.now() });
      }
      primed.current = true;

      setCaptions((previous) => {
        const pending = previous.filter(
          (line) => String(line.id).startsWith("local-") && Date.now() - new Date(line.createdAt).getTime() < 6000,
        );
        const fromServer = page.items.map((item) => ({
          id: item.id,
          text: item.text,
          source: item.source,
          createdAt: item.createdAt || item.created_date,
        }));
        return [...fromServer, ...pending]
          .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
          .slice(-8);
      });
    };

    load();
    const interval = setInterval(load, 1000);
    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, [code]);

  const { status: readStatus, readout, error: readError, handRef: myHandRef } = useSignRecognition({
    videoRef: selfVideoRef,
    overlayRef: selfOverlayRef,
    active: reading,
    mode,
    roomCode: code,
    // The trained model sees the whole window, so it reads the signing; the
    // bundled per-frame classifier would only double every caption.
    onFrame: stream.push,
    // A read sign joins the sentence being built instead of firing a line of its own;
    // spelled letters join the word in progress, without spaces.
    onWord: (word) => {
      // Spell mode builds a word letter by letter; a read sign, on the other
      // hand, leaves for the other side the moment it is recognised.
      if (mode === "spell") {
        setDraft((previous) => `${previous}${word}`.slice(0, 40));
        return;
      }
      if (stream.enabled) return;
      sendMySign(word);
    },
  });

  // The hearing side reads the person facing them: the signs on the stage become
  // text here, on this device, without the other side pressing anything.
  const {
    status: peerReadStatus,
    readout: peerReadout,
    error: peerReadError,
  } = useSignRecognition({
    videoRef: peerVideoRef,
    active: role === "hearing" && Boolean(remoteStream),
    mode: "signs",
    roomCode: code,
    onWord: (word) => {
      // When the person in front of you is on the signing side, their own device
      // already sends what they sign — reading it here too would double it.
      if (peerMode === "deaf") return;
      sendTheirSign(word);
    },
  });

  const submitJoin = (event) => {
    event.preventDefault();
    joinCall(joinCode);
  };

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/join/${code}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const leave = () => {
    endCall();
    navigate({ to: "/" });
  };

  const lastCaption = groupCaptions(captions, 1)[0];

  return (
    <div className="flex min-h-screen flex-col bg-background lg:h-screen lg:overflow-hidden">
      <header className="flex flex-wrap items-center gap-2 border-b border-border bg-card px-3 py-2.5 sm:px-4">
        <Link to="/" className="flex items-center gap-2 rounded-xl py-1 pr-2 text-sm font-bold tracking-tight text-foreground">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Hand className="h-4 w-4" aria-hidden="true" />
          </span>
          SignBridge
        </Link>

        {code && (
          <button
            type="button"
            onClick={copyInvite}
            className="flex items-center gap-2 rounded-full border border-border bg-secondary/60 px-3 py-1.5 text-xs font-semibold text-foreground"
            title="Copy the invite link"
          >
            <span className="font-mono tracking-[0.18em]">{code}</span>
            {copied ? <Check className="h-3.5 w-3.5 text-sign" aria-hidden="true" /> : <Link2 className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>
        )}

        <span className="ml-auto flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              status === "connected" ? "bg-sign" : status === "error" ? "bg-destructive" : "bg-muted-foreground"
            }`}
          />
          {STATUS_TEXT[status] || status}
        </span>

        {code && peerWasHere && (
          <span
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
              peerPresent
                ? "border-sign/50 bg-sign/10 text-foreground"
                : "border-border bg-secondary/60 text-muted-foreground"
            }`}
            title={peerPresent ? "The other person is in the call" : "The other person left, your room is still open"}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${peerPresent ? "bg-sign" : "bg-muted-foreground"}`} />
            {peerPresent ? "They're here" : "They left · I'm still here"}
          </span>
        )}

        {role && (
          <div className="flex items-center gap-1.5">
            <span
              className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-bold ${
                role === "deaf"
                  ? "border-sign/60 bg-sign/15 text-foreground"
                  : "border-primary/50 bg-primary/10 text-foreground"
              }`}
            >
              {role === "deaf" ? (
                <Hand className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {role === "deaf" ? "Deaf · I sign" : "Hearing · I speak"}
            </span>
            <button
              type="button"
              onClick={() => chooseRole(null)}
              className="flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
            >
              <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
              change
            </button>
          </div>
        )}
      </header>

      {error && (
        <p className="mx-3 mt-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm leading-relaxed text-foreground lg:mx-4">
          {error}
        </p>
      )}

      <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 lg:flex-row lg:p-4">
        <section
          aria-label="Call stage"
          className="mascot-stage relative min-h-[320px] overflow-hidden rounded-3xl border border-border lg:min-h-0 lg:flex-1"
        >
          {remoteStream ? (
            <video
              ref={peerVideoRef}
              autoPlay
              playsInline
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 grid place-items-center px-6 text-center">
              <div>
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-white/15 bg-white/5">
                  <Video className="h-5 w-5 text-white/60" aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-semibold text-white/85">
                  {code ? "Waiting for the other person" : "No call yet"}
                </p>
                <p className="mx-auto mt-1 max-w-[34ch] text-xs leading-relaxed text-white/60">
                  {code
                    ? "Send them this link. Once they join, their camera fills this stage."
                    : "Create a call on the right, or join one with a code. Your camera appears here."}
                </p>
                {code && (
                  <StageInvite code={code} inviteUrl={inviteUrl} copied={copied} onCopy={copyInvite} />
                )}
              </div>
            </div>
          )}

          {remoteStream && (
            <span className="absolute left-3 top-3 z-10 flex items-center gap-2 rounded-full bg-black/55 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-sign" />
              Your partner ·{" "}
              {peerMode === "deaf" ? "deaf, signing" : peerMode === "hearing" ? "hearing, speaking" : "on camera"}
            </span>
          )}

          {code && peerWasHere && peerPresent === false && (
            <div className="absolute inset-x-3 top-16 z-10 rounded-2xl border border-white/15 bg-black/65 px-4 py-3 text-center backdrop-blur">
              <p className="text-sm font-semibold text-white">They left the call, but you're still here.</p>
              <p className="mt-1 text-[11px] leading-relaxed text-white/70">
                Room <span className="font-mono tracking-[0.16em] text-sign">{code}</span> stays open — send it again and
                they join right back in.
              </p>
            </div>
          )}

          <div className="absolute right-3 top-3 z-10 w-[132px] sm:w-[188px]">
            <SelfTile
              videoRef={selfVideoRef}
              overlayRef={selfOverlayRef}
              hasVideo={Boolean(localStream)}
              mode={role}
            />
          </div>

          <SigningTile word={signingWord} speed={speed} onFinished={finishWord} />

          <LiveSpelling letters={mySpelling} />

          {lastCaption && (
            <p className="pointer-events-none absolute bottom-3 left-[166px] right-3 z-10 hidden rounded-xl bg-black/60 px-3 py-2 text-[15px] font-medium leading-snug text-white backdrop-blur sm:block sm:left-[244px]">
              <span className="mr-2 align-middle font-mono text-[10px] uppercase tracking-[0.14em] text-sign">
                {SOURCE_LABEL[lastCaption.source] || lastCaption.source}
              </span>
              {lastCaption.text}
            </p>
          )}
        </section>

        <aside className="space-y-3 pb-20 lg:w-[358px] lg:shrink-0 lg:overflow-y-auto lg:pb-2 lg:pr-1">
          {role === null && <RoleChoice onChoose={chooseRole} />}

          {role === "deaf" && <StreamStatus stream={stream} />}

          {role === "deaf" && (
            <SignReaderPanel
              active={reading}
              onToggle={() => setReading((current) => !current)}
              hasCamera={Boolean(localStream)}
              status={readStatus}
              readout={readout}
              error={readError}
              mode={mode}
              onModeChange={setMode}
            />
          )}

          {role && (
            <TranslationPanel lines={captions} confidence={readout?.confidence} roomCode={code} />
          )}

          {role === "deaf" && (
            <SpeechToSignPanel
              onCaption={pushCaption}
              onEnqueue={enqueueWords}
              word={signingWord}
              speed={speed}
              onSpeedChange={setSpeed}
            />
          )}

          {role === "hearing" && (
            <PeerSignReader
              active={Boolean(remoteStream)}
              status={peerReadStatus}
              readout={peerReadout}
              error={peerReadError}
            />
          )}

          {role === "hearing" && <SpeakPanel onSpoken={(text) => pushCaption(text, "speech")} />}

          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <p className="eyebrow px-4 pt-3 sm:px-5">Tools</p>
            <div className="divide-y divide-border">
              {role === "deaf" && (
                <SidebarFold icon={GraduationCap} title="Teach the camera your hand" summary="show a letter, press learn">
                  <LetterCalibrate handRef={myHandRef} hasCamera={Boolean(localStream)} compact />
                </SidebarFold>
              )}

              {role === "deaf" && (
                <SidebarFold icon={Hand} title="Your sentence" summary="type a line by hand, then Say it">
                  <SayPanel draft={draft} onDraftChange={setDraft} onSay={(text) => pushCaption(text, "sign")} compact />
                </SidebarFold>
              )}

              <SidebarFold icon={MessageSquare} title="Live captions" summary="both directions, in one strip">
                <CaptionStrip
                  lines={captions}
                  emptyText="Captions appear here: your signs on one side, their speech on the other."
                  compact
                />
              </SidebarFold>

              <SidebarFold icon={Sparkles} title="Full sentences" summary="the assistant joins the signs as they come">
                <SentenceTranscript roomCode={code} lines={captions} compact />
              </SidebarFold>

              {code && (
                <SidebarFold icon={QrCode} title="This room" summary={`code ${code} · share the link`}>
                  <RoomShare code={code} compact />
                </SidebarFold>
              )}
            </div>
          </div>

          {!code && (
            <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
              <h2 className="text-sm font-semibold text-foreground">Start or join a call</h2>
              <button
                type="button"
                onClick={createCall}
                disabled={busy}
                className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create a call
              </button>

              <form onSubmit={submitJoin} className="mt-3 flex gap-2">
                <input
                  aria-label="Room code"
                  value={joinCode}
                  onChange={(event) => setJoinCode(event.target.value.toUpperCase().slice(0, 6))}
                  placeholder="ABC123"
                  className="h-10 w-full rounded-xl border border-border bg-background px-3 font-mono text-sm uppercase tracking-[0.2em] text-foreground placeholder:text-muted-foreground/60"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="h-10 shrink-0 rounded-xl border border-border bg-secondary/60 px-3 text-sm font-semibold text-foreground disabled:opacity-50"
                >
                  Join
                </button>
              </form>
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">No account needed to join a call.</p>
            </section>
          )}

          <CaptionAssistant roomCode={code} lines={captions} />

          <SignTakeCoach roomCode={code} />
        </aside>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-3">
        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-white/10 bg-foreground px-3 py-2 shadow-[0_18px_40px_-18px_rgba(36,21,9,0.8)]">
          <MeetControl
            icon={Camera}
            label={localStream ? "Camera on" : "Start camera"}
            active={Boolean(localStream)}
            disabled={Boolean(localStream) || busy}
            onClick={startCamera}
          />
          {role === "deaf" && (
            <MeetControl
              icon={Hand}
              label={reading ? "Stop reading my signs" : "Read my signs"}
              active={reading}
              disabled={!localStream}
              onClick={() => setReading((current) => !current)}
            />
          )}
          {code && <MeetControl icon={PhoneOff} label="Leave the call" danger onClick={leave} />}
        </div>
      </div>
    </div>
  );
}