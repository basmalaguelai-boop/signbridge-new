import { Ear } from "lucide-react";

// The hearing side reads the person in front of them; this shows what the camera
// is making of their hands right now.
export default function PeerSignReader({ active, status, readout, error }) {
  const word = readout.label || (readout.rejected ? "sign?" : "—");

  const helper = error
    ? error
    : !active
      ? "Their camera is not here yet — the reader starts by itself when they join."
      : status === "loading"
        ? "Loading the hand model…"
        : readout.label
          ? "Held steady, so it went into the captions below."
          : "Watching their hands; every sign they make lands in the captions below.";

  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Their signs, as text</h2>
          <p className="mt-1 text-xs text-muted-foreground">read from the video in front of you</p>
        </div>
        <span
          className={`flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ${
            active ? "border-sign/50 bg-sign/10 text-foreground" : "border-border bg-secondary/60 text-muted-foreground"
          }`}
        >
          <Ear className="h-3 w-3" aria-hidden="true" />
          {active ? "live" : "idle"}
        </span>
      </div>

      <p className="mt-3 font-heading text-3xl font-semibold tracking-tight text-foreground">{word}</p>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{helper}</p>
    </section>
  );
}