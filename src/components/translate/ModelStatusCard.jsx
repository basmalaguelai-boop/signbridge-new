import { AlertTriangle, CheckCircle2, Loader2, XCircle } from "lucide-react";

const ORDER = ["translate", "isolated", "fingerspell"];

function Row({ name, module }) {
  const loaded = module.state === "loaded";
  return (
    <li className="rounded-xl border border-border bg-background/60 p-3">
      <div className="flex items-start gap-2">
        {loaded ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sign" aria-hidden="true" />
        ) : (
          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        )}
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">{module.title || name}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {loaded ? module.can : module.reason || "not loaded"}
          </p>
          {loaded && module.cannot && (
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground/90">
              <span className="font-semibold text-foreground/80">Cannot: </span>
              {module.cannot}
            </p>
          )}
          {loaded && module.labels === "unavailable" && (
            <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              class labels not published
            </p>
          )}
        </div>
      </div>
    </li>
  );
}

export default function ModelStatusCard({ status, checking, onCheck }) {
  const health = status?.health;
  const modules = health?.modules || {};
  const names = ORDER.filter((name) => modules[name]).concat(Object.keys(modules).filter((n) => !ORDER.includes(n)));

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">The backend</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {status?.configured
              ? `connected to ${status.host}${health?.device ? ` · ${health.device}` : ""}`
              : "no endpoint configured yet"}
          </p>
        </div>
        <button
          type="button"
          onClick={onCheck}
          disabled={checking}
          className="inline-flex h-9 items-center gap-2 rounded-xl border border-border px-3 text-sm font-semibold text-foreground disabled:opacity-50"
        >
          {checking ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {checking ? "Checking…" : "Check the backend"}
        </button>
      </div>

      {!status?.configured && (
        <p className="mt-3 rounded-xl border border-border bg-secondary/50 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          Set <span className="font-mono">ASL_INFERENCE_URL</span> and{" "}
          <span className="font-mono">ASL_INFERENCE_KEY</span> in the app&apos;s secrets once the backend is deployed.
          Until then this page can upload a clip but has nowhere to send it.
        </p>
      )}

      {status?.configured && !status.hasKey && (
        <p className="mt-3 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-foreground">
          <span className="font-mono">ASL_INFERENCE_KEY</span> is not set, so the backend will refuse the call.
        </p>
      )}

      {health && !health.reachable && (
        <p className="mt-3 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-foreground">
          {health.reason}
        </p>
      )}

      {names.length > 0 && (
        <ul className="mt-3 space-y-2">
          {names.map((name) => (
            <Row key={name} name={name} module={modules[name]} />
          ))}
        </ul>
      )}

      {health?.reachable && health.reason && (
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{health.reason}</p>
      )}
    </section>
  );
}