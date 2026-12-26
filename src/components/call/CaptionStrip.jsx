import { cn } from "@/lib/utils";
import { groupCaptions } from "@/lib/captionGroups";

const SOURCE_STYLE = {
  sign: { label: "sign", className: "border-sign/50 bg-sign/10 text-sign" },
  speech: { label: "speech", className: "border-primary/50 bg-primary/15 text-violet-300" },
};

export default function CaptionStrip({ lines = [], emptyText, className = "", compact = false }) {
  const visible = groupCaptions(lines, 3);

  return (
    <section
      aria-live="polite"
      aria-label="Live captions"
      className={cn(compact ? "" : "rounded-2xl border border-border bg-card p-4 sm:p-5", className)}
    >
      {!compact && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="eyebrow">Live captions</h2>
          <span className="text-[11px] font-medium text-muted-foreground">Both directions, in one strip</span>
        </div>
      )}

      {visible.length === 0 ? (
        <p className="text-[17px] leading-relaxed text-muted-foreground">{emptyText}</p>
      ) : (
        <ul className="space-y-3">
          {visible.map((line, index) => {
            const style = SOURCE_STYLE[line.source] || SOURCE_STYLE.speech;
            return (
              <li key={line.id ?? index} className="flex items-start gap-3">
                <span
                  className={cn(
                    "mt-1 shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em]",
                    style.className,
                  )}
                >
                  {style.label}
                </span>
                <p className={cn("caption-text", index < visible.length - 1 && "opacity-60")}>{line.text}</p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}