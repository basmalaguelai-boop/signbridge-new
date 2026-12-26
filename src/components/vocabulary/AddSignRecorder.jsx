import { useEffect, useRef, useState } from "react";
import { Camera, CircleDot, Square } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { loadHandLandmarker, splitHands } from "@/lib/mediapipe";
import { buildVector } from "@/lib/signPoses";

const TAKES = 30;
const TAKE_MS = 2000;
const SAMPLE_MS = 100;

const PHRASE_PRESETS = ["HELLO MY NAME IS", "MY NAME IS", "HOW ARE YOU", "THANK YOU", "NICE TO MEET YOU"];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default function AddSignRecorder({ ownerEmail, onSaved }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const cancelledRef = useRef(false);

  const [label, setLabel] = useState("");
  const [stage, setStage] = useState("idle"); // idle | camera | recording | saving | done
  const [take, setTake] = useState(0);
  const [frames, setFrames] = useState(0);
  const [message, setMessage] = useState("");

  useEffect(
    () => () => {
      cancelledRef.current = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  const startCamera = async () => {
    setMessage("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setStage("camera");
    } catch {
      setStage("idle");
      setMessage("Camera blocked — allow it from the icon in the address bar, then try again.");
    }
  };

  const record = async () => {
    const clean = label.trim().toUpperCase().replace(/[^A-Z ]/g, "").replace(/\s+/g, " ");
    if (!clean) {
      setMessage("Type the word or phrase this sign means first.");
      return;
    }

    cancelledRef.current = false;
    setMessage("");
    setStage("recording");
    setFrames(0);

    try {
      const landmarker = await loadHandLandmarker();
      const takes = [];

      for (let takeIndex = 1; takeIndex <= TAKES; takeIndex += 1) {
        if (cancelledRef.current) break;
        setTake(takeIndex);

        const rows = [];
        const startedAt = performance.now();
        while (performance.now() - startedAt < TAKE_MS) {
          if (cancelledRef.current) break;
          await sleep(SAMPLE_MS);

          const video = videoRef.current;
          if (!video || video.readyState < 2) continue;

          const result = landmarker.detectForVideo(video, performance.now());
          const { right, left } = splitHands(result);
          if (!right && !left) continue;

          rows.push(buildVector(right, left).map((value) => value.toFixed(4)).join(","));
          setFrames((current) => current + 1);
        }

        if (rows.length >= 8) {
          takes.push({ label: clean, landmarks: rows.join("\n"), frames: rows.length, owner: ownerEmail || "" });
        }
        await sleep(320);
      }

      if (cancelledRef.current) {
        setStage("camera");
        setMessage("Recording stopped. Nothing was saved.");
        return;
      }

      if (takes.length === 0) {
        setStage("camera");
        setMessage("No hand was seen. Keep one hand in frame and try again.");
        return;
      }

      setStage("saving");
      await base44.entities.SignTake.bulkCreate(takes);
      setStage("done");
      setMessage(`${takes.length} takes of ${clean} saved. It signs once the model is retrained in the notebook.`);
      onSaved?.();
    } catch (error) {
      setStage("camera");
      setMessage(error?.message || "Recording failed. Try again.");
    }
  };

  const reset = () => {
    setStage(streamRef.current ? "camera" : "idle");
    setTake(0);
    setFrames(0);
    setMessage("");
    setLabel("");
  };

  const busy = stage === "recording" || stage === "saving";

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-semibold text-foreground">Add a sign</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        {TAKES} takes of 2 seconds each. Only the 21 landmark points per hand are stored — never video. A whole phrase
        works too: type it in full, and it arrives on the call as one line.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-border bg-[#0e1a22]">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`h-full w-full -scale-x-100 object-cover ${stage === "idle" ? "invisible" : ""}`}
          />
          {stage === "idle" && (
            <div className="absolute inset-0 grid place-items-center px-6 text-center text-xs text-white/60">
              Your camera preview appears here.
            </div>
          )}
          {stage === "recording" && (
            <span className="absolute left-2 top-2 flex items-center gap-1.5 rounded-full bg-black/70 px-2 py-1 text-[11px] font-semibold text-white">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
              take {take}/{TAKES}
            </span>
          )}
        </div>

        <div>
          <label htmlFor="sign-label" className="text-xs font-medium text-muted-foreground">
            Word or phrase for this sign
          </label>
          <input
            id="sign-label"
            value={label}
            onChange={(event) =>
              setLabel(
                event.target.value
                  .toUpperCase()
                  .replace(/[^A-Z ]/g, "")
                  .slice(0, 32),
              )
            }
            placeholder="HELLO MY NAME IS"
            disabled={busy}
            className="mt-2 h-10 w-full rounded-xl border border-border bg-background px-3 font-mono text-sm tracking-[0.14em] text-foreground placeholder:text-muted-foreground/50 disabled:opacity-60"
          />

          <div className="mt-2 flex flex-wrap gap-1.5">
            {PHRASE_PRESETS.map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => setLabel(phrase)}
                disabled={busy}
                className="rounded-full border border-border bg-secondary/60 px-2.5 py-1 font-mono text-[11px] tracking-[0.08em] text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
              >
                {phrase}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {stage === "idle" ? (
              <button
                type="button"
                onClick={startCamera}
                className="flex h-10 items-center gap-2 rounded-xl border border-border bg-secondary/70 px-3 text-sm font-semibold text-foreground"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                Start camera
              </button>
            ) : (
              <button
                type="button"
                onClick={record}
                disabled={busy}
                className="flex h-10 items-center gap-2 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                <CircleDot className="h-4 w-4" aria-hidden="true" />
                {stage === "saving" ? "Saving…" : stage === "done" ? "Record again" : "Record 30 takes"}
              </button>
            )}

            {stage === "recording" && (
              <button
                type="button"
                onClick={() => {
                  cancelledRef.current = true;
                }}
                className="flex h-10 items-center gap-2 rounded-xl border border-border bg-secondary/70 px-3 text-sm font-semibold text-foreground"
              >
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                Stop
              </button>
            )}

            {stage === "done" && (
              <button
                type="button"
                onClick={reset}
                className="flex h-10 items-center rounded-xl border border-border bg-secondary/70 px-3 text-sm font-semibold text-foreground"
              >
                Another sign
              </button>
            )}
          </div>

          <p className="mt-3 text-xs text-muted-foreground">
            {frames} frames captured
            {stage === "recording" ? " — repeat the sign naturally, one hand visible." : ""}
          </p>

          {message && <p className="mt-2 text-xs leading-relaxed text-foreground">{message}</p>}

          <p className="mt-3 rounded-lg border border-sign/40 bg-sign/10 px-3 py-2 text-xs leading-relaxed text-foreground/80">
            Not trained yet: a new sign only works after someone retrains the model in the notebook and replaces
            model.json.
          </p>
        </div>
      </div>
    </section>
  );
}