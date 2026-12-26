import { AlertTriangle, Cpu, Loader2, Radio } from "lucide-react";

// One honest line about where the reading comes from: the trained model on the
// inference service, or the small bundled model on this device.
export default function StreamStatus({ stream }) {
  if (!stream) return null;

  const { state, error, latency, health, enabled, model, vocabulary } = stream;

  if (state === "live" && enabled) {
    return (
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-sign/40 bg-sign/10 px-3 py-2 text-[11px] font-semibold text-foreground">
        <Radio className="h-3.5 w-3.5 text-sign" aria-hidden="true" />
        Trained model live
        {model ? <span className="font-normal text-muted-foreground">· {model}</span> : null}
        {vocabulary ? <span className="font-normal text-muted-foreground">· {vocabulary} signs</span> : null}
        {latency ? <span className="font-normal text-muted-foreground">· {latency} ms</span> : null}
      </p>
    );
  }

  if (state === "error") {
    return (
      <p className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] leading-relaxed text-foreground">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-destructive" aria-hidden="true" />
        {error || "The recognition service did not answer."} Reading on this device instead.
      </p>
    );
  }

  if (state === "off") {
    return (
      <p className="flex items-start gap-2 rounded-xl border border-border bg-secondary/50 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
        <Cpu className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          On-device model only: 13 whole signs and the manual alphabet.{" "}
          {health?.reason ? `The trained model is not serving: ${health.reason}.` : "No trained model is connected."}
        </span>
      </p>
    );
  }

  return (
    <p className="flex items-center gap-2 rounded-xl border border-border bg-secondary/50 px-3 py-2 text-[11px] text-muted-foreground">
      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
      Checking the recognition service…
    </p>
  );
}