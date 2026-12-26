import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getInferenceStatus, recognizeSignWindow } from "@/lib/asl-stream-fns";

// How many frames one request carries, and how often it is sent. At 30 fps a
// 96-frame window is about three seconds of signing, sent roughly twice a
// second: continuous enough to read, small enough to stay on a phone connection.
const WINDOW = 96;
const INTERVAL_MS = 650;
// A sign that ends this close to the live edge may still be changing, so it is
// left for the next window rather than delivered half-formed.
const SETTLE_FRAMES = 5;
// Frames sent per request. The service resamples to its own fixed window, so
// halving the sample rate halves the traffic without losing a sign.
const MAX_SEND = 64;

function thin(window) {
  if (window.length <= MAX_SEND) return window;
  const stride = Math.ceil(window.length / MAX_SEND);
  const out = [];
  for (let index = 0; index < window.length; index += stride) out.push(window[index]);
  const newest = window[window.length - 1];
  if (out[out.length - 1] !== newest) out.push(newest);
  return out;
}

// MediaPipe hands 21 landmarks as {x, y, z}; the service wants 63 flat numbers.
function flatten(hand) {
  if (!Array.isArray(hand) || hand.length !== 21) return null;
  const out = new Array(63);
  for (let index = 0; index < 21; index += 1) {
    const point = hand[index];
    out[index * 3] = Number(point?.x ?? 0);
    out[index * 3 + 1] = Number(point?.y ?? 0);
    out[index * 3 + 2] = Number(point?.z ?? 0);
  }
  return out.every(Number.isFinite) ? out : null;
}

/**
 * Continuous recognition through the trained model.
 *
 * Landmarks arrive from the camera loop; this hook keeps a rolling window and
 * sends it to the inference service, then hands back only the signs it has not
 * already reported. When no backend is configured or the model is not loaded,
 * `enabled` stays false and the caller keeps using the bundled on-device model.
 */
export default function useAslStream({ active, onSigns, dominance = "right" }) {
  const recognize = useServerFn(recognizeSignWindow);
  const status = useServerFn(getInferenceStatus);

  const [health, setHealth] = useState(null);
  const [state, setState] = useState("idle"); // idle | live | error | off
  const [error, setError] = useState("");
  const [recent, setRecent] = useState([]);
  const [latency, setLatency] = useState(null);

  const frames = useRef([]);
  const counter = useRef(0);
  const deliveredTo = useRef(-1);
  const busy = useRef(false);
  const onSignsRef = useRef(onSigns);
  const enabled = Boolean(health?.health?.ready);

  useEffect(() => {
    onSignsRef.current = onSigns;
  }, [onSigns]);

  // Ask once whether the trained model is there; the answer rarely changes mid-call.
  useEffect(() => {
    if (!active) return undefined;
    let alive = true;
    status()
      .then((answer) => {
        if (alive) setHealth(answer);
      })
      .catch(() => {
        if (alive) setHealth({ configured: false, health: { ready: false, reason: "the app could not reach its own server" } });
      });
    return () => {
      alive = false;
    };
  }, [active, status]);

  useEffect(() => {
    if (!active) {
      setState("idle");
      frames.current = [];
      return undefined;
    }
    if (!health) return undefined;
    if (!health.health?.ready) {
      setState("off");
      return undefined;
    }
    setState("live");

    const timer = setInterval(async () => {
      if (busy.current) return;
      const buffer = frames.current;
      if (buffer.length < 24) return;

      const window = thin(buffer.slice(-WINDOW));
      const ids = window.map((frame) => frame.id);
      const newest = ids[ids.length - 1];

      busy.current = true;
      try {
        const answer = await recognize({
          data: {
            frames: window.map((frame) => ({ t: frame.t, l: frame.l, r: frame.r })),
            fps: 30,
            dominance,
          },
        });

        if (!answer) return;
        if (!answer.ready) {
          setState("off");
          setError(answer.reason || "");
          return;
        }

        setError("");
        setLatency(answer.latencyMs || null);

        // Segments arrive with window-relative indices; map them onto the frame
        // ids we actually sent, so a sign is never reported twice as the window slides.
        const fresh = [];
        for (const sign of answer.signs) {
          const endId = ids[Math.min(ids.length - 1, Math.max(0, sign.end))] ?? newest;
          if (endId <= deliveredTo.current) continue;
          if (endId > newest - SETTLE_FRAMES) continue;
          fresh.push({ ...sign, endId });
        }
        for (const run of answer.fingerspelling) {
          const endId = ids[Math.min(ids.length - 1, Math.max(0, run.end))] ?? newest;
          if (endId <= deliveredTo.current) continue;
          if (endId > newest - SETTLE_FRAMES) continue;
          fresh.push({ gloss: run.text, confidence: run.confidence, uncertain: run.confidence < 0.6, endId, spelled: true });
        }

        if (fresh.length === 0) return;

        fresh.sort((a, b) => a.endId - b.endId);
        deliveredTo.current = fresh[fresh.length - 1].endId;
        setRecent((previous) => [...previous, ...fresh.map((sign) => sign.gloss)].slice(-8));
        onSignsRef.current?.(fresh);
      } catch (failure) {
        setState("error");
        setError(failure?.message || "The recognition service did not answer.");
      } finally {
        busy.current = false;
      }
    }, INTERVAL_MS);

    return () => clearInterval(timer);
  }, [active, health, dominance, recognize]);

  /** Called once per camera frame by the recognition loop. */
  const push = useCallback((frame) => {
    counter.current += 1;
    frames.current.push({
      id: counter.current,
      t: Math.round(frame.time || 0),
      l: flatten(frame.left),
      r: flatten(frame.right),
    });
    // Keep a little more than one window so a segment can settle before it is sent.
    if (frames.current.length > WINDOW * 2) frames.current = frames.current.slice(-WINDOW * 2);
  }, []);

  const reset = useCallback(() => {
    frames.current = [];
    deliveredTo.current = -1;
    setRecent([]);
    setError("");
  }, []);

  return {
    push,
    reset,
    enabled,
    state,
    error,
    recent,
    latency,
    health: health?.health || null,
    configured: Boolean(health?.configured),
    vocabulary: health?.health?.vocabulary || 0,
    model: health?.health?.model || null,
  };
}