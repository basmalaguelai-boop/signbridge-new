import { VideoOff } from "lucide-react";
import { cn } from "@/lib/utils";

// The small "you" tile that floats on the stage, in the manner of a meeting app.
export default function SelfTile({ videoRef, overlayRef, hasVideo = false, mode = null }) {
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/20 bg-[#0e1a22]">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={cn("h-full w-full -scale-x-100 object-cover", !hasVideo && "invisible")}
      />
      {overlayRef && (
        <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100" />
      )}

      {!hasVideo && (
        <span className="absolute inset-0 grid place-items-center">
          <VideoOff className="h-4 w-4 text-white/50" aria-hidden="true" />
        </span>
      )}

      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-black/55 px-2 py-1">
        <span className="text-[10px] font-semibold text-white">
          You{mode === "deaf" ? " · signing" : mode === "hearing" ? " · speaking" : ""}
        </span>
        <span className="flex items-center gap-1 text-[9px] font-medium text-white/70">
          <span className={cn("h-1 w-1 rounded-full", hasVideo ? "bg-sign" : "bg-white/40")} />
          {hasVideo ? "Live" : "Off"}
        </span>
      </div>
    </div>
  );
}