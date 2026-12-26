import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { submitCorrection } from "@/lib/recognition-fns";
import { Button } from "@/components/ui/button";

// A signer teaching the system where it read them wrong. Nothing is kept as
// training data unless they tick the consent box, and no video is ever stored.
export default function CorrectionForm() {
  const send = useServerFn(submitCorrection);
  const [gloss, setGloss] = useState("");
  const [suggested, setSuggested] = useState("");
  const [context, setContext] = useState("");
  const [consented, setConsented] = useState(false);
  const [state, setState] = useState("idle"); // idle | sending | sent | error
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (!gloss.trim() || !suggested.trim() || !consented) return;
    setState("sending");
    setError("");
    try {
      await send({ data: { gloss, suggested, context: context || undefined, consented: true } });
      setState("sent");
      setGloss("");
      setSuggested("");
      setContext("");
      setConsented(false);
    } catch (submitError) {
      setState("error");
      setError(submitError?.message || "The correction could not be saved.");
    }
  };

  return (
    <section className="rounded-3xl border border-border bg-card p-5">
      <p className="eyebrow">Contribute</p>
      <h2 className="mt-1 font-heading text-lg text-foreground">Seen a sign read wrong?</h2>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        Tell us what you actually signed. With your consent it becomes a training example for a human reviewer — no
        camera recording is stored.
      </p>

      <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Read as
          <input
            value={gloss}
            onChange={(event) => setGloss(event.target.value)}
            placeholder="SORRY"
            className="mt-1 h-9 w-full rounded-xl border border-border bg-background px-3 font-mono text-sm font-normal uppercase tracking-normal text-foreground placeholder:text-muted-foreground/60"
          />
        </label>
        <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          I signed
          <input
            value={suggested}
            onChange={(event) => setSuggested(event.target.value)}
            placeholder="PLEASE"
            className="mt-1 h-9 w-full rounded-xl border border-border bg-background px-3 font-mono text-sm font-normal uppercase tracking-normal text-foreground placeholder:text-muted-foreground/60"
          />
        </label>
        <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground sm:col-span-2">
          Context (optional)
          <input
            value={context}
            onChange={(event) => setContext(event.target.value)}
            placeholder="I was asking for help in a shop"
            className="mt-1 h-9 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal tracking-normal text-foreground placeholder:text-muted-foreground/60"
          />
        </label>

        <label className="flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground sm:col-span-2">
          <input
            type="checkbox"
            checked={consented}
            onChange={(event) => setConsented(event.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-border"
          />
          I agree that this correction may be used to improve SignBridge's recognition.
        </label>

        <div className="flex items-center gap-3 sm:col-span-2">
          <Button type="submit" disabled={state === "sending" || !gloss.trim() || !suggested.trim() || !consented}>
            {state === "sending" ? "Sending…" : "Send correction"}
          </Button>
          {state === "sent" && <span className="text-xs text-sign">Thank you — a reviewer will look at it.</span>}
          {state === "error" && <span className="text-xs text-destructive">{error}</span>}
        </div>
      </form>
    </section>
  );
}