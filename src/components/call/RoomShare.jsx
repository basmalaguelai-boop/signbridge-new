import { useEffect, useState } from "react";
import { Check, Copy, QrCode } from "lucide-react";

export default function RoomShare({ code, compact = false }) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const link = `${origin}/join/${code}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className={compact ? "" : "rounded-2xl border border-border bg-card p-4 sm:p-5"}>
      {!compact && (
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-foreground">This room</h2>
            <p className="mt-1 text-xs text-muted-foreground">share the code or the link</p>
          </div>
          <QrCode className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        </div>
      )}

      <p className="mt-2 font-mono text-3xl font-medium tracking-[0.28em] text-foreground">{code}</p>

      <div className="mt-4 flex items-center gap-2">
        <input
          readOnly
          value={link}
          aria-label="Shareable call link"
          onFocus={(event) => event.target.select()}
          className="h-9 w-full truncate rounded-lg border border-border bg-background px-2.5 font-mono text-[11px] text-muted-foreground"
        />
        <button
          type="button"
          onClick={copyLink}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-secondary/60 px-2.5 text-xs font-semibold text-foreground"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-sign" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>

      {link && (
        <div className="mt-4 flex items-center gap-4 rounded-xl border border-border bg-secondary/40 p-3">
          <img
            src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=0&data=${encodeURIComponent(link)}`}
            alt={`QR code for the call link ${link}`}
            width={88}
            height={88}
            className="rounded-md bg-white p-1"
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            Scan to join on a phone. Both cameras connect directly; some strict networks need a relay this build does
            not include.
          </p>
        </div>
      )}
    </section>
  );
}