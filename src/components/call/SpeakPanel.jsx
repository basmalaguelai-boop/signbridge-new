import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Send } from "lucide-react";
import { startListening } from "@/lib/speech";

// The hearing side's panel: you speak, the words become a caption the other
// person reads and Nour signs on their own screen.
export default function SpeakPanel({ onSpoken }) {
  const [listening, setListening] = useState(false);
  const [partial, setPartial] = useState("");
  const [typed, setTyped] = useState("");
  const [notice, setNotice] = useState("");
  const controllerRef = useRef(null);

  useEffect(() => () => controllerRef.current?.stop(), []);

  const toggle = () => {
    if (listening) {
      controllerRef.current?.stop();
      controllerRef.current = null;
      setListening(false);
      return;
    }
    setNotice("");
    const controller = startListening({
      onFinal: (text) => {
        setPartial("");
        onSpoken?.(text);
      },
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

  const submit = (event) => {
    event.preventDefault();
    const text = typed.trim();
    if (!text) return;
    onSpoken?.(text);
    setTyped("");
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-foreground">Your voice</h2>
      <p className="mt-1 text-xs text-muted-foreground">you speak, it becomes text for them</p>

      <button
        type="button"
        onClick={toggle}
        className={`mt-4 flex h-24 w-full flex-col items-center justify-center gap-2 rounded-2xl border text-sm font-semibold transition-colors ${
          listening
            ? "border-sign/60 bg-sign/15 text-foreground"
            : "border-border bg-secondary/60 text-muted-foreground hover:border-sign/50 hover:text-foreground"
        }`}
      >
        {listening ? <MicOff className="h-6 w-6" aria-hidden="true" /> : <Mic className="h-6 w-6" aria-hidden="true" />}
        {listening ? "Listening — tap to stop" : "Start speaking"}
      </button>

      <p className="mt-3 min-h-[20px] text-xs leading-relaxed text-muted-foreground">
        {partial ? <span className="text-foreground">hearing: {partial}</span> : "Your words appear in the caption strip above."}
      </p>

      <form onSubmit={submit} className="mt-3">
        <label htmlFor="spoken-line" className="text-xs font-medium text-muted-foreground">
          Or type the line
        </label>
        <div className="mt-2 flex gap-2">
          <input
            id="spoken-line"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            placeholder="Hello, how are you?"
            className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground/60"
          />
          <button
            type="submit"
            disabled={!typed.trim()}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-sign px-3 text-sm font-semibold text-sign-foreground disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Send
          </button>
        </div>
      </form>

      {notice && <p className="mt-3 text-xs leading-relaxed text-sign">{notice}</p>}
    </section>
  );
}