import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Send } from "lucide-react";
import { startListening } from "@/lib/speech";
import { framesForWord } from "@/lib/signPoses";

// The controls for speech to sign. Nour herself signs on the call stage, so
// this panel only listens, types and sets the speed.
export default function SpeechToSignPanel({ onCaption, onEnqueue, word = "", speed = 1, onSpeedChange }) {
  const [typed, setTyped] = useState("");
  const [partial, setPartial] = useState("");
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState("");
  const controllerRef = useRef(null);

  useEffect(() => () => controllerRef.current?.stop(), []);

  const handleFinal = (text) => {
    setPartial("");
    onCaption?.(text, "speech");
    onEnqueue?.(text);
  };

  const toggleListening = () => {
    if (listening) {
      controllerRef.current?.stop();
      controllerRef.current = null;
      setListening(false);
      return;
    }
    setNotice("");
    const controller = startListening({
      onFinal: handleFinal,
      onPartial: setPartial,
      onNotice: (message) => {
        setNotice(message);
        setListening(false);
      },
    });
    if (controller) {
      controllerRef.current = controller;
      setListening(true);
    }
  };

  const submitTyped = (event) => {
    event.preventDefault();
    const text = typed.trim();
    if (!text) return;
    onCaption?.(text, "speech");
    onEnqueue?.(text);
    setTyped("");
  };

  const plan = framesForWord(word);

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_20px_40px_-34px_rgba(74,38,20,0.6)]">
      <div className="flex items-center justify-between gap-3 bg-gradient-to-br from-sign/20 via-card to-card px-4 py-3.5 sm:px-5">
        <div>
          <p className="eyebrow">Speech to sign</p>
          <p className="mt-1 text-xs text-muted-foreground">what is heard here, signed by Nour</p>
        </div>
        <button
          type="button"
          onClick={toggleListening}
          className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
            listening
              ? "border-sign bg-sign text-sign-foreground"
              : "border-border bg-card text-muted-foreground hover:text-foreground"
          }`}
        >
          {listening ? <MicOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Mic className="h-3.5 w-3.5" aria-hidden="true" />}
          {listening ? "Stop" : "Listen"}
        </button>
      </div>

      <div className="px-4 pb-4 pt-3 sm:px-5">
      <div className="flex min-h-[22px] flex-wrap items-center gap-2 text-xs">
        {word ? (
          <>
            <span className="rounded-full border border-sign/50 bg-sign/15 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-sign">
              Nour signs {word}
            </span>
            {plan.fingerspelled && (
              <span className="rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground">
                (fingerspelled)
              </span>
            )}
          </>
        ) : (
          <span className="text-muted-foreground">
            {partial ? `hearing: ${partial}` : "Waiting for a word."}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-center gap-3">
        <label htmlFor="sign-speed" className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          speed
        </label>
        <input
          id="sign-speed"
          type="range"
          min="0.5"
          max="2"
          step="0.25"
          value={speed}
          aria-label="Signing speed"
          onChange={(event) => onSpeedChange?.(Number(event.target.value))}
          className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-foreground/15 accent-[#12766f]"
        />
        <span className="w-10 text-right font-mono text-[11px] text-foreground">{Number(speed).toFixed(2)}×</span>
      </div>

      <form onSubmit={submitTyped} className="mt-3 flex gap-2">
        <input
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          aria-label="Type a line for Nour to sign"
          placeholder="Type it for Nour…"
          className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground/60"
        />
        <button
          type="submit"
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-sign px-3 text-sm font-semibold text-sign-foreground transition-transform active:scale-95"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          Sign it
        </button>
      </form>

      {notice && <p className="mt-2.5 text-xs leading-relaxed text-sign">{notice}</p>}
      </div>
    </section>
  );
}