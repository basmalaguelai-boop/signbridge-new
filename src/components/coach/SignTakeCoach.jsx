import { useState } from "react";
import { GraduationCap } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import SignTakeCoachChat from "@/components/coach/SignTakeCoachChat";

export default function SignTakeCoach({ roomCode }) {
  const [open, setOpen] = useState(false);

  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sign/30 bg-sign/[0.06] px-4 py-3 sm:px-5">
      <div>
        <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <GraduationCap className="h-4 w-4 text-sign" aria-hidden="true" />
          SignTake coach
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Learn to record a take mid-call: framing, light, and how many takes a sign needs.
        </p>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <button
            type="button"
            className="flex h-9 items-center gap-2 rounded-full border border-sign/50 bg-sign/15 px-3 text-xs font-semibold text-foreground transition-colors hover:bg-sign/25"
          >
            Ask
          </button>
        </DialogTrigger>

        <DialogContent className="max-w-lg gap-0 overflow-hidden border-border bg-card p-0">
          <DialogHeader className="border-b border-border px-5 py-4 text-left">
            <DialogTitle className="text-base text-foreground">SignTake coach</DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-muted-foreground">
              {roomCode ? `Coaching while room ${roomCode} is live.` : "How takes are recorded and trained."}
            </DialogDescription>
          </DialogHeader>

          {open && <SignTakeCoachChat roomCode={roomCode} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}