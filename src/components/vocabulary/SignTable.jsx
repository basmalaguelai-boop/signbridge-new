export default function SignTable({ labels = [], takesByLabel = {}, accuracyByLabel = {}, learnedLabels = [] }) {
  if (labels.length === 0) {
    return <p className="text-sm text-muted-foreground">Loading the model…</p>;
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="hidden grid-cols-[1.4fr_1fr_1fr] gap-4 border-b border-border px-5 py-3 text-xs uppercase tracking-[0.14em] text-muted-foreground sm:grid">
        <span>Sign</span>
        <span>Accuracy in the notebook</span>
        <span className="text-right">Takes recorded</span>
      </div>

      <ul className="divide-y divide-border">
        {labels.map((label) => {
          const takes = takesByLabel[label] || 0;
          const accuracy = accuracyByLabel[label];

          return (
            <li key={label} className="grid grid-cols-[1fr_auto] gap-2 px-5 py-3.5 sm:grid-cols-[1.4fr_1fr_1fr] sm:items-center sm:gap-4">
              <span className="font-mono text-sm tracking-[0.1em] text-foreground">{label}</span>

              <span className="text-xs sm:text-sm">
                {learnedLabels.includes(label) ? (
                  <span className="rounded-full border border-sign/40 bg-sign/10 px-2 py-0.5 text-[11px] font-semibold text-sign">
                    Learned here
                  </span>
                ) : accuracy == null ? (
                  <span className="text-muted-foreground">Not measured</span>
                ) : (
                  <span className="font-mono text-foreground">{Math.round(accuracy * 100)}%</span>
                )}
              </span>

              <span className="col-span-2 text-xs text-muted-foreground sm:col-span-1 sm:text-right sm:text-sm">
                {takes > 0 ? `${takes} take${takes === 1 ? "" : "s"}` : "—"}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}