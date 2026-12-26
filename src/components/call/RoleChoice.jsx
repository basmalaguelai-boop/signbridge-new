import { ArrowRight, Hand, Volume2 } from "lucide-react";

const ROLES = [
  {
    id: "hearing",
    icon: Volume2,
    title: "I speak, I read",
    body: "You talk out loud. Their signs reach you as text in the caption strip, word by word.",
    tag: "hearing side",
  },
  {
    id: "deaf",
    icon: Hand,
    title: "I sign, I watch",
    body: "Your signs become text for them, and everything they say is signed on screen by Nour.",
    tag: "signing side",
  },
];

// Asked before the first call: the two directions are different jobs, and the
// panels this side needs depend on which one you are doing.
export default function RoleChoice({ onChoose }) {
  return (
    <section className="rounded-3xl border border-border bg-card p-4 sm:p-5">
      <p className="eyebrow">Before you start</p>
      <h2 className="mt-2 font-heading text-lg font-semibold text-foreground">Which side of the call are you on?</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Both directions stay open; this only decides what sits in front of you.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {ROLES.map(({ id, icon: Icon, title, body, tag }) => (
          <button
            key={id}
            type="button"
            onClick={() => onChoose(id)}
            className="group rounded-2xl border border-border bg-secondary/40 p-4 text-left transition-colors hover:border-primary/60 hover:bg-primary/[0.08]"
          >
            <span className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl border border-border bg-secondary/60">
                <Icon className="h-4 w-4 text-sign" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{tag}</span>
            </span>
            <span className="mt-3 flex items-center gap-1.5 font-heading text-base font-semibold text-foreground">
              {title}
              <ArrowRight
                className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-sign"
                aria-hidden="true"
              />
            </span>
            <span className="mt-1.5 block text-sm leading-relaxed text-muted-foreground">{body}</span>
          </button>
        ))}
      </div>

      <p className="mt-3 text-xs text-muted-foreground">You can switch whenever you like.</p>
    </section>
  );
}