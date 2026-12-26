import { Check, Link2 } from "lucide-react";

export default function StageInvite({ code, inviteUrl, copied, onCopy }) {
  return (
    <div className="mx-auto mt-4 w-full max-w-[320px] rounded-2xl border border-white/15 bg-white/5 p-3 text-left">
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/50">Room code</p>
      <div className="mt-1 flex items-center justify-between gap-2">
        <span className="font-mono text-xl tracking-[0.22em] text-white">{code}</span>
        <button
          type="button"
          onClick={onCopy}
          className="flex shrink-0 items-center gap-1.5 rounded-full bg-sign px-3 py-1.5 text-[11px] font-bold text-sign-foreground transition-opacity hover:opacity-90"
        >
          {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Link2 className="h-3.5 w-3.5" aria-hidden="true" />}
          {copied ? "Copied" : "Copy invite link"}
        </button>
      </div>

      {inviteUrl && (
        <p className="mt-2 truncate font-mono text-[11px] leading-relaxed text-white/55" title={inviteUrl}>
          {inviteUrl}
        </p>
      )}
    </div>
  );
}