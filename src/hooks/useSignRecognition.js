import { useEffect, useRef, useState } from "react";
import { loadHandLandmarker, splitHands, drawOverlay } from "@/lib/mediapipe";
import { classify, loadModel, SignVote } from "@/lib/classifier";
import { buildVector } from "@/lib/signPoses";
import { matchLetter } from "@/lib/letters";
import { base44 } from "@/api/base44Client";

const EMPTY_READOUT = { label: null, guess: null, confidence: 0, distance: null, rejected: false, hands: 0 };

// Every confirmed reading is logged, so the numbers on the recognition page are
// measured instead of claimed. Only the label, the confidence and the timing
// leave the device — never landmarks, and never video.
function recordReading(word, outcome, latencyMs, roomCode) {
  base44.entities.RecognitionLog.create({
    gloss: word,
    confidence: Math.max(0, Math.min(1, outcome.confidence || 0)),
    latencyMs: Math.round(Math.min(Math.max(latencyMs, 0), 60000)),
    source: outcome.origin === "learned" ? "learned" : outcome.origin === "letter" ? "letter" : "sign",
    status: outcome.rejected ? "unsupported" : (outcome.confidence || 0) < 0.6 ? "uncertain" : "accepted",
    roomCode: roomCode || undefined,
  }).catch(() => {
    // A dropped reading must never interrupt signing.
  });
}

export default function useSignRecognition({
  videoRef,
  overlayRef,
  active,
  onWord,
  onFrame,
  mode = "signs",
  roomCode = "",
}) {
  const [status, setStatus] = useState("idle"); // idle | loading | reading | error
  const [readout, setReadout] = useState(EMPTY_READOUT);
  const [error, setError] = useState("");
  const onWordRef = useRef(onWord);
  // Every processed frame can be handed to the trained model, which needs the
  // window rather than one frame. The bundled model still answers per frame.
  const onFrameRef = useRef(onFrame);
  // The last hand read off this video, so it can be taught as a letter.
  const handRef = useRef(null);
  const roomRef = useRef(roomCode);

  useEffect(() => {
    onWordRef.current = onWord;
  }, [onWord]);

  useEffect(() => {
    onFrameRef.current = onFrame;
  }, [onFrame]);

  useEffect(() => {
    roomRef.current = roomCode;
  }, [roomCode]);

  useEffect(() => {
    if (!active) {
      setStatus("idle");
      setReadout(EMPTY_READOUT);
      return undefined;
    }

    let cancelled = false;
    let animationFrame = 0;
    let lastRun = 0;
    let lastPublish = 0;
    let lastLabel = null;
    // When the hand currently in view first appeared: the segment's latency.
    let segmentStart = 0;
    const spelling = mode === "spell";
    // A handshape is confirmed over a short window, whether it turns out to be a
    // learned sign or a letter of a spelled word.
    const votes = new SignVote({ size: 8, needed: 5, cooldownMs: 1100 });

    setStatus("loading");
    setError("");

    const run = async () => {
      let landmarker;
      let model;
      try {
        [landmarker, model] = await Promise.all([loadHandLandmarker(), loadModel()]);
      } catch (loadError) {
        if (!cancelled) {
          setStatus("error");
          setError(loadError?.message || "The hand model could not load.");
        }
        return;
      }
      if (cancelled) return;
      setStatus("reading");

      const loop = () => {
        if (cancelled) return;
        animationFrame = requestAnimationFrame(loop);

        const video = videoRef.current;
        if (!video || video.readyState < 2 || !video.videoWidth) return;

        const now = performance.now();
        if (now - lastRun < 60) return;
        lastRun = now;

        let result;
        try {
          result = landmarker.detectForVideo(video, now);
        } catch {
          return;
        }

        const { right, left } = splitHands(result);
        handRef.current = right || left || null;
        drawOverlay(overlayRef?.current, video, [right, left]);
        onFrameRef.current?.({ left, right, time: now });

        if (!right && !left) {
          segmentStart = 0;
          votes.push(null);
          if (now - lastPublish > 250) {
            lastPublish = now;
            lastLabel = null;
            setReadout(EMPTY_READOUT);
          }
          return;
        }

        if (!segmentStart) segmentStart = now;

        let outcome;
        if (spelling) {
          outcome = letterOutcome(matchLetter(right || left));
        } else {
          outcome = classify(buildVector(right, left), model);
          // A hand that is none of the bundled signs may still be a letter: read
          // it rather than throwing the shape away.
          if (outcome.rejected) {
            const spelled = matchLetter(right || left);
            if (spelled && !spelled.rejected) outcome = letterOutcome(spelled);
          }
        }
        const word = votes.push(outcome.label);

        if (outcome.label !== lastLabel || now - lastPublish > 220) {
          lastLabel = outcome.label;
          lastPublish = now;
          setReadout({
            label: outcome.label,
            guess: outcome.guess,
            confidence: outcome.confidence,
            distance: outcome.distance,
            rejected: outcome.rejected,
            origin: outcome.origin,
            hands: (right ? 1 : 0) + (left ? 1 : 0),
          });
        }

        if (word) {
          onWordRef.current?.(word);
          recordReading(word, outcome, now - segmentStart, roomRef.current);
        }
      };

      animationFrame = requestAnimationFrame(loop);
    };

    run();

    return () => {
      cancelled = true;
      cancelAnimationFrame(animationFrame);
    };
  }, [active, videoRef, overlayRef, mode]);

  return { status, readout, error, handRef };
}

function letterOutcome(match) {
  if (!match) {
    return { label: null, guess: null, confidence: 0, distance: null, rejected: true, origin: null };
  }
  return {
    label: match.rejected ? null : match.label,
    guess: match.label,
    confidence: match.confidence,
    distance: match.distance,
    rejected: match.rejected,
    origin: match.rejected ? null : "letter",
  };
}