import { useCallback, useState } from "react";
import { Check, Eraser, Hand, Loader2 } from "lucide-react";
import { LETTERS, letterVector } from "@/lib/letters";
import { forgetLetters, readLetters, teachLetter } from "@/lib/letterSamples";

/** Teach the camera this person's own hand, one letter at a time. */
export default function LetterCalibrate({ handRef, hasCamera, compact = false }) {
  const [label, setLabel] = useState("A");
  const [taught, setTaught] = useState(() => Object.keys(readLetters()));
  const [note, setNote] = useState("");

  const learn = useCallback(() => {
    const vector = letterVector(handRef?.current);
    if (!vector) {
      setNote("No hand in view — hold it up, then press again.");
      return;
    }
    setTaught(Object.keys(teachLetter(label, vector)));
    setNote(`${label} learned`);
  }, [handRef, label]);

  const reset = () => {
    forgetLetters();
    setTaught([]);
    setNote("Teaching cleared");
  };

  return (
    <section className={compact ? "" : "rounded-2xl border border-border bg-card p-4 sm:p-5"}>
      <div className={compact ? "flex justify-end" : "flex items-start justify-between gap-3"}>
        {!compact && (
          <div>
            <h2 className="text-sm font-semibold text-foreground">Teach the camera your hand</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Show a letter, press learn. Taught letters read at once.
            </p>
          </div>
        )}
        <span className="shrink-0 rounded-full border border-border px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
          {taught.length}/26
        </span>
      </div>

      <div className={compact ? "mt-2 grid grid-cols-7 gap-1" : "mt-3 grid grid-cols-7 gap-1"}>
        {LETTERS.map((letter) => {
          const known = taught.includes(letter);
          const selected = label === letter;
          return (
            <button
              key={letter}
              type="button"
              onClick={() => {
                setLabel(letter);
                setNote("");
              }}
              className={`relative h-8 rounded-lg border font-mono text-xs transition-colors ${
                selected
                  ? "border-primary bg-primary/15 text-foreground"
                  : "border-border bg-secondary/40 text-muted-foreground hover:text-foreground"
              }`}
            >
              {letter}
              {known && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-sign" />}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={learn}
          disabled={!hasCamera}
          className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50"
        >
          {hasCamera ? <Hand className="h-3.5 w-3.5" aria-hidden="true" /> : <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
          Learn {label}
        </button>
        {taught.length > 0 && (
          <button
            type="button"
            onClick={reset}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </button>
        )}
      </div>

      <p className="mt-2 flex min-h-[16px] items-center gap-1.5 text-xs text-muted-foreground">
        {note && (note.endsWith("learned") ? <Check className="h-3.5 w-3.5 text-sign" aria-hidden="true" /> : null)}
        {note || "Nothing leaves this device."}
      </p>
    </section>
  );
}