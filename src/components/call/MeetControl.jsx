import { cn } from "@/lib/utils";

// One round button of the call bar, in the manner of a real meeting app.
export default function MeetControl({ icon: Icon, label, onClick, active = false, disabled = false, danger = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={cn(
        "grid h-11 w-11 place-items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40",
        danger
          ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
          : active
            ? "bg-sign text-sign-foreground hover:bg-sign/90"
            : "bg-white/10 text-background hover:bg-white/20",
      )}
    >
      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
    </button>
  );
}