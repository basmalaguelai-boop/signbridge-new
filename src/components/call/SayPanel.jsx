import { Eraser, Send } from "lucide-react";
import QuickPhrases from "@/components/call/QuickPhrases";
import { suggestionsFor } from "@/lib/phrases";

// The signing side's mouth: signs land in the draft, suggestion chips finish the
// sentence, quick phrases send a whole line. Nothing is sent until "Say it".
export default function SayPanel({ draft, onDraftChange, onSay, compact = false }) {
  const tokens = draft.trim().split(/\s+/).filter(Boolean);
  const suggestions = suggestionsFor(draft);

  const pick = (phrase) => {
    onDraftChange(tokens.length <= 1 ? phrase : `${draft.trim()} ${phrase}`);
  };

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    onSay(text);
    onDraftChange("");
  };

  return (
    <section className={compact ? "" : "rounded-2xl border border-border bg-card p-4 sm:p-5"}>
      <div className={compact ? "flex justify-end" : "flex items-start justify-between gap-3"}>
        {!compact && (
          <div>
            <h2 className="text-sm font-semibold text-foreground">Your sentence</h2>
            <p className="mt-1 text-xs text-muted-foreground">signs go out on their own; typed words collect here</p>
          </div>
        )}
        <span className="font-mono text-[11px] text-muted-foreground">{tokens.length}/12</span>
      </div>

      <div className="mt-2 min-h-[64px] rounded-xl border border-border bg-secondary/60 px-3 py-2.5">
        {draft ? (
          <p className="text-[17px] leading-[1.5] font-medium tracking-tight text-foreground">{draft}</p>
        ) : (
          <p className="text-sm leading-relaxed text-muted-foreground">
            Every sign you make is already on its way. Type here to add a line by hand, then "Say it".
          </p>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {suggestions.map((phrase) => (
          <button
            key={phrase}
            type="button"
            onClick={() => pick(phrase)}
            className="rounded-lg border border-border/80 bg-secondary/40 px-2.5 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:border-sign/50 hover:text-foreground"
          >
            {phrase}
          </button>
        ))}
      </div>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={send}
          disabled={!draft.trim()}
          className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-sign px-3 text-sm font-semibold text-sign-foreground disabled:opacity-40"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          Say it
        </button>
        <button
          type="button"
          onClick={() => onDraftChange("")}
          disabled={!draft}
          className="flex h-10 items-center gap-1.5 rounded-xl border border-border bg-secondary/60 px-3 text-sm font-semibold text-muted-foreground disabled:opacity-40"
        >
          <Eraser className="h-4 w-4" aria-hidden="true" />
          Clear
        </button>
      </div>

      <QuickPhrases onSay={onSay} />
    </section>
  );
}