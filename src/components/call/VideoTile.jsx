import { cn } from "@/lib/utils";
import { VideoOff } from "lucide-react";

export default function VideoTile({
  label,
  hint,
  videoRef,
  overlayRef,
  hasVideo = false,
  mirrored = false,
  muted = true,
  statusLabel,
  className = "",
}) {
  return (
    <div
      className={cn(
        "relative aspect-video w-full overflow-hidden rounded-3xl border border-border bg-[#0e1a22]",
        className,
      )}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        className={cn("h-full w-full object-cover", mirrored && "-scale-x-100", !hasVideo && "invisible")}
      />
      {overlayRef && (
        <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100" />
      )}

      {!hasVideo && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full border border-border bg-white/[0.03]">
            <VideoOff className="h-5 w-5 text-white/60" aria-hidden="true" />
          </span>
          <p className="max-w-[22ch] text-sm leading-relaxed text-white/70">{hint}</p>
        </div>
      )}

      <div className="absolute left-3 top-3 flex items-center gap-2">
        <span className="rounded-full border border-white/10 bg-black/65 px-3 py-1 text-xs font-semibold tracking-wide text-white backdrop-blur">
          {label}
        </span>
        {statusLabel && (
          <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/65 px-2.5 py-1 text-[11px] font-medium text-white/80 backdrop-blur">
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                statusLabel === "Live" ? "bg-sign" : "bg-white/50",
              )}
            />
            {statusLabel}
          </span>
        )}
      </div>
    </div>
  );
}