import { useState } from "react";
import { Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import CaptionChat from "@/components/call/CaptionChat";

export default function CaptionAssistant({ roomCode, lines }) {
  const [open, setOpen] = useState(false);

  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 sm:px-5">
      <div>
        <h2 className="text-sm font-semibold text-foreground">Caption assistant</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Ask what a line means, or have the captions rewritten clearly.
        </p>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <button
            type="button"
            className="flex h-9 items-center gap-2 rounded-full border border-primary/50 bg-primary/15 px-3 text-xs font-semibold text-foreground transition-colors hover:bg-primary/25"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Open
          </button>
        </DialogTrigger>

        <DialogContent className="max-w-lg gap-0 overflow-hidden border-border bg-card p-0">
          <DialogHeader className="border-b border-border px-5 py-4 text-left">
            <DialogTitle className="text-base text-foreground">Caption assistant</DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-muted-foreground">
              {roomCode
                ? `Reading the live captions of room ${roomCode}.`
                : "Explains and rewrites the captions of this call."}
            </DialogDescription>
          </DialogHeader>

          {open && <CaptionChat roomCode={roomCode} lines={lines} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}