// One measured number on the administration dashboard.
export default function StatCard({ label, value, hint, tone = "default" }) {
  const value_tone =
    tone === "good" ? "text-sign" : tone === "warn" ? "text-amber-700" : "text-foreground";

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className={`mt-2 font-heading text-2xl font-bold tabular-nums ${value_tone}`}>{value}</p>
      {hint && <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  );
}