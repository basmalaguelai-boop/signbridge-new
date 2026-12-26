import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listCorrections, reviewCorrection } from "@/lib/recognition-fns";
import { Button } from "@/components/ui/button";

// The review queue: signers' corrections waiting for a human decision. Accepting
// one makes it usable as training data; it never changes a model by itself.
export default function CorrectionQueue({ onReviewed }) {
  const fetchQueue = useServerFn(listCorrections);
  const review = useServerFn(reviewCorrection);
  const [items, setItems] = useState([]);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    fetchQueue().then(setItems);
  }, [fetchQueue]);

  const decide = async (item, status) => {
    setBusyId(item.id);
    await review({ data: { id: item.id, status } });
    setItems((previous) => previous.filter((entry) => entry.id !== item.id));
    setBusyId(null);
    onReviewed?.();
  };

  return (
    <section className="rounded-3xl border border-border bg-card">
      <div className="border-b border-border px-5 py-4">
        <p className="eyebrow">Corrections</p>
        <h2 className="mt-1 font-heading text-lg text-foreground">Awaiting validation</h2>
      </div>

      {items.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">Nothing waiting. Corrections submitted with consent appear here.</p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-foreground">
                  <span className="font-mono text-muted-foreground line-through">{item.gloss}</span>
                  <span className="mx-2 text-muted-foreground">→</span>
                  <span className="font-mono font-semibold">{item.suggested}</span>
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {item.context || "no context given"}
                  {typeof item.confidence === "number" && ` · reported ${Math.round(item.confidence * 100)}%`}
                  {item.consented ? " · reuse consented" : " · no reuse consent"}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={busyId === item.id}
                onClick={() => decide(item, "rejected")}
              >
                Reject
              </Button>
              <Button size="sm" disabled={busyId === item.id} onClick={() => decide(item, "validated")}>
                Validate
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}