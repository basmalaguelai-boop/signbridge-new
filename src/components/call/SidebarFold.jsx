import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

// One row of the call sidebar's tool list. It sits inside a shared card, so the
// column reads as one tidy list instead of a stack of panels.
export default function SidebarFold({ icon: Icon, title, summary, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-secondary/50 sm:px-5"
      >
        {Icon && (
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-secondary/70 text-muted-foreground">
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-foreground">{title}</span>
          {summary && <span className="block truncate text-[11px] text-muted-foreground">{summary}</span>}
        </span>
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 text-muted-foreground/70 transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {open && <div className="px-4 pb-3.5 sm:px-5">{children}</div>}
    </section>
  );
}