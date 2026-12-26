import { useState } from "react";
import { Sparkles, Trash2, Wand2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { clearLearned, MIN_TAKES, trainFromTakes } from "@/lib/learnedModel";

// Turns the recordings on this page into a working vocabulary. No server, no
// notebook: the browser averages the recorded landmarks and keeps the result on
// this device, so a word starts being recognised as soon as it is trained.
export default function TrainPanel({ model, learned, onTrained }) {
  const [stage, setStage] = useState("idle");
  const [message, setMessage] = useState("");
  const words = learned?.words || [];

  const train = async () => {
    if (!model) return;
    setStage("training");
    setMessage("");
    try {
      const page = await base44.entities.SignTake.list({ sort: "-created_date", limit: 300 });
      const result = trainFromTakes(page.items || [], model);
      if (!result.words.length) {
        setMessage(
          `Nothing to learn from yet: a word needs ${MIN_TAKES} recordings, and each recording is one short take.`,
        );
        setStage("idle");
        return;
      }
      const skipped = result.skipped.length
        ? ` Skipped ${result.skipped.map((item) => `${item.label} (${item.count})`).join(", ")} — fewer than ${MIN_TAKES} takes.`
        : "";
      setMessage(
        `${result.words.length} word${result.words.length === 1 ? "" : "s"} learned on this device from ${result.totalTakes} recordings.${skipped}`,
      );
      setStage("done");
      onTrained?.();
    } catch {
      setMessage("The recordings could not be read. Check the connection and try again.");
      setStage("idle");
    }
  };

  const forget = () => {
    clearLearned();
    setMessage("Words learned on this device were forgotten. The original signs still work.");
    setStage("idle");
    onTrained?.();
  };

  return (
    <section className="rounded-3xl border border-sign/30 bg-sign/[0.06] p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Sparkles className="h-4 w-4 text-sign" aria-hidden="true" />
            Train the model here
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Every recording made below is a take of one hand. Training averages those takes into one prototype per
            word, right in this browser, and keeps it on this device — so the vocabulary grows past the starter signs
            instead of waiting for a notebook export. {MIN_TAKES} takes per word minimum.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={train}
            disabled={!model || stage === "training"}
            className="flex h-10 items-center gap-2 rounded-xl bg-sign px-4 text-sm font-semibold text-sign-foreground disabled:opacity-50"
          >
            <Wand2 className="h-4 w-4" aria-hidden="true" />
            {stage === "training" ? "Training…" : "Train now"}
          </button>
          {words.length > 0 && (
            <button
              type="button"
              onClick={forget}
              className="flex h-10 items-center gap-2 rounded-xl border border-border bg-secondary/60 px-3 text-sm font-semibold text-muted-foreground hover:text-foreground"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Forget
            </button>
          )}
        </div>
      </div>

      {words.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-sign/20 pt-3">
          <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">learned here</span>
          {words.map((word) => (
            <span
              key={word.label}
              className="rounded-full border border-sign/40 bg-sign/10 px-2.5 py-1 font-mono text-[11px] tracking-[0.1em] text-sign"
            >
              {word.label} · {word.takes}
            </span>
          ))}
        </div>
      )}

      {message && <p className="mt-3 text-sm leading-relaxed text-foreground">{message}</p>}
    </section>
  );
}