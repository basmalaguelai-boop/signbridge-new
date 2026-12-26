const MODES = [
  { id: "signs", label: "Signs" },
  { id: "spell", label: "Spell A–Z" },
];

export default function SignReaderPanel({ active, onToggle, hasCamera, status, readout, error, mode, onModeChange }) {
  const spelling = mode === "spell";
  const word = readout.label || (readout.rejected ? (spelling ? "letter?" : "sign?") : "—");

  const helper = !hasCamera
    ? "Start your camera first — nothing leaves this device."
    : status === "loading"
      ? "Loading the hand model…"
      : status === "error"
        ? error
        : spelling
          ? readout.rejected
            ? "This hand is between two letters, so we refuse to guess one."
            : readout.label
              ? "Held steady, so it joined the word being spelled."
              : "Form one letter at a time, palm to the camera, and hold it."
          : readout.rejected
            ? "This hand is between two letters, so we refuse to guess one."
            : readout.label
              ? readout.origin === "letter"
                ? "Letters build the word; a short pause sends it on."
                : "Held steady, so it went straight to the other person."
              : "Hold one hand up, palm or back towards the camera.";

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_20px_40px_-34px_rgba(74,38,20,0.6)]">
      <div className="flex items-start justify-between gap-3 bg-gradient-to-br from-primary/20 via-card to-card px-4 py-3.5 sm:px-5">
        <div>
          <p className="eyebrow">{spelling ? "Letter to text" : "Sign to text"}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {spelling ? "spell any word, on this device" : "your hands, read on this device"}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggle}
          disabled={!hasCamera}
          className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
            active
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-muted-foreground hover:text-foreground"
          } disabled:cursor-not-allowed disabled:opacity-50`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${active ? "animate-pulse bg-primary-foreground" : "bg-muted-foreground"}`} />
          {active ? "Stop reading" : spelling ? "Read my letters" : "Read my signs"}
        </button>
      </div>

      <div className="px-4 pb-4 pt-3 sm:px-5">

      <div className="flex gap-1 rounded-full border border-border bg-secondary/50 p-1">
        {MODES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onModeChange(item.id)}
            className={`h-7 flex-1 rounded-full text-[11px] font-semibold transition-colors ${
              mode === item.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="relative mt-3 overflow-hidden rounded-2xl bg-foreground px-4 py-3.5">
        <span className="pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full bg-sign/30 blur-2xl" />
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-sign">
          {spelling ? "now spelling" : "now seeing"}
        </p>
        <p className="mt-1 font-heading text-4xl font-bold leading-none tracking-tight text-background">{word}</p>
        {(readout.origin === "learned" || readout.origin === "letter") && (
          <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-sign">
            {readout.origin === "learned" ? "learned on this device" : "fingerspelled"}
          </p>
        )}
        <p className="mt-2.5 flex flex-wrap items-center gap-x-2 font-mono text-[10px] uppercase tracking-[0.1em] text-background/50">
          <span>conf {Math.round((readout.confidence || 0) * 100)}%</span>
          <span className="text-background/25">·</span>
          <span>dist {readout.distance == null ? "—" : readout.distance.toFixed(2)}</span>
          <span className="text-background/25">·</span>
          <span>
            {readout.hands} {readout.hands === 1 ? "hand" : "hands"}
          </span>
        </p>
      </div>

        <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">{helper}</p>
      </div>
    </section>
  );
}