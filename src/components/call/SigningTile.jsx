import NourMascot from "@/components/sign/NourMascot";

// Nour signs down the left edge of the call stage: her whole figure, with the
// word she is signing always visible, so a gesture is readable at a glance.
export default function SigningTile({ word = "", speed = 1, onFinished }) {
  return (
    <div className="absolute bottom-3 left-3 z-10 w-[150px] overflow-hidden rounded-2xl border border-white/15 bg-[#0b1723] shadow-[0_20px_44px_-22px_rgba(0,0,0,0.95)] sm:w-[212px]">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-2.5 py-1.5">
        <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/75">Nour</span>
        <span className="flex items-center gap-1.5">
          <span className={`h-1.5 w-1.5 rounded-full ${word ? "bg-sign" : "bg-white/30"}`} />
          <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-white/45">
            {word ? "signing" : "ready"}
          </span>
        </span>
      </div>

      <div className="h-[176px] sm:h-[248px]">
        <NourMascot word={word} speed={speed} onFinished={onFinished} />
      </div>

      <div className="border-t border-white/10 bg-black/30 px-2.5 py-1.5">
        <p className="truncate font-mono text-[10px] uppercase tracking-[0.12em] text-sign">
          {word || "waiting for words"}
        </p>
      </div>
    </div>
  );
}