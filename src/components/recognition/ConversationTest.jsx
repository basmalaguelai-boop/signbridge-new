import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Play } from "lucide-react";
import { interpretSigns } from "@/lib/recognition-fns";
import { Button } from "@/components/ui/button";

// The acceptance conversation, run through the language layer for real.
//
// The glosses below are an ASL-ordered reading of the exchange, not a claim that
// the recogniser can produce them from video. Running them tests the sentence
// and conversation modules end to end, with the meaning each turn should carry.
const SAMPLE = [
  { glosses: "HI YOU HOW TODAY", confidence: 0.9, expected: "Hi! How are you today?" },
  { glosses: "ME GOOD BUT ME TIRED BECAUSE ME STUDY ALL-NIGHT", confidence: 0.82, expected: "I'm good, but I'm tired because I studied all night." },
  { glosses: "YOU EXAM TOMORROW", confidence: 0.55, expected: "Do you have an exam tomorrow?" },
  { glosses: "YES ME HAVE MATHEMATICS EXAM", confidence: 0.88, expected: "Yes, I have a mathematics exam." },
  { glosses: "GOOD-LUCK YOU WANT ME HELP YOU STUDY", confidence: 0.74, expected: "Good luck! Do you want me to help you study?" },
  { glosses: "YES THANK-YOU THAT GREAT", confidence: 0.9, expected: "Yes, thank you. That would be great." },
];

export default function ConversationTest() {
  const interpret = useServerFn(interpretSigns);
  const [runs, setRuns] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  const run = async () => {
    setRunning(true);
    setError("");
    const results = [];
    const history = [];
    try {
      for (const turn of SAMPLE) {
        const answer = await interpret({
          data: {
            lines: turn.glosses.split(" ").map((text) => ({ text, confidence: turn.confidence })),
            language: "en",
            context: history.slice(-3),
          },
        });
        history.push(answer.sentence);
        results.push({ ...turn, answer });
        setRuns([...results]);
      }
    } catch (runError) {
      setError(runError?.message || "The run stopped early.");
    }
    setRunning(false);
  };

  return (
    <section className="rounded-3xl border border-border bg-card">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <p className="eyebrow">Acceptance test</p>
          <h2 className="mt-1 font-heading text-lg text-foreground">The sample conversation</h2>
          <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted-foreground">
            Six turns of glosses run through the sentence and conversation modules with the meaning each turn should
            carry. This tests the language layer, not the camera.
          </p>
        </div>
        <Button onClick={run} disabled={running} size="sm">
          <Play className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          {running ? "Running…" : "Run the conversation"}
        </Button>
      </div>

      {error && <p className="px-5 pt-3 text-xs text-destructive">{error}</p>}

      {!runs && !running && (
        <p className="px-5 py-6 text-sm text-muted-foreground">
          Run it to see the sentence produced for each turn, side by side with the meaning it should carry.
        </p>
      )}

      {runs && (
        <ul className="divide-y divide-border">
          {runs.map((run) => (
            <li key={run.glosses} className="grid gap-1.5 px-5 py-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">{run.glosses}</p>
              <p className="text-sm text-foreground">{run.answer.sentence}</p>
              <p className="text-[11px] text-muted-foreground">
                expected: {run.expected}
                {run.answer.uncertain.length > 0 && ` · unsure of ${run.answer.uncertain.join(", ")}`}
                {run.answer.safety !== "none" && ` · flagged ${run.answer.safety}`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}