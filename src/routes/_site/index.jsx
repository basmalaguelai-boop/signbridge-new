import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Hand, MessageSquare, Video } from "lucide-react";
import SignBridgeMark from "@/components/SignBridgeMark";

export const Route = createFileRoute("/_site/")({
  head: () => ({
    meta: [
      { title: "SignBridge — a call both sides can read" },
      {
        name: "description",
        content:
          "Two-way sign language calls: on-camera signs become text, speech becomes signs performed by Nour.",
      },
    ],
  }),
  component: HomePage,
});

const MODES = [
  {
    id: "deaf",
    icon: Hand,
    title: "I sign",
    body: "The camera reads my hands, and Nour signs what the other person says.",
  },
  {
    id: "hearing",
    icon: MessageSquare,
    title: "I speak",
    body: "My voice becomes captions, and their signs appear as text.",
  },
];

function HomePage() {
  const navigate = useNavigate();
  const [role, setRole] = useState("deaf");

  const startCall = () => {
    try {
      window.localStorage.setItem("signbridge.role", role);
    } catch {
      /* the address bar still carries the choice */
    }
    navigate({ to: "/call", search: { role, start: 1 } });
  };

  return (
    <div className="grid-backdrop min-h-[calc(100vh-64px)]">
      <div className="mx-auto flex w-full max-w-[720px] flex-col items-center px-4 py-14 text-center sm:px-6 lg:py-20">
        <SignBridgeMark className="h-14 w-14" />

        <h1 className="mt-6 font-heading text-[46px] font-extrabold leading-[1.02] tracking-[-0.03em] text-foreground sm:text-[62px]">
          Sign<span className="text-pop">Bridge</span>
        </h1>
        <p className="mt-3 max-w-xl text-[17px] font-semibold leading-snug text-primary sm:text-[19px]">
          Two-way sign language calls for deaf and hearing people
        </p>
        <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          Your hands become text, and their speech becomes signs performed by Nour. No installation, no account to join.
        </p>

        <p className="mt-9 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">How do you communicate?</p>
        <div className="mt-3 grid w-full gap-3 sm:grid-cols-2">
          {MODES.map(({ id, icon: Icon, title, body }) => {
            const selected = role === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setRole(id)}
                aria-pressed={selected}
                className={`rounded-3xl border p-4 text-left transition-colors sm:p-5 ${
                  selected
                    ? "border-primary bg-primary/[0.06]"
                    : "border-border bg-card hover:border-primary/40 hover:bg-primary/[0.03]"
                }`}
              >
                <span
                  className={`grid h-10 w-10 place-items-center rounded-xl ${
                    selected ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="mt-3 block font-heading text-lg font-bold text-foreground">{title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{body}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={startCall}
          className="mt-7 flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-primary to-pop px-7 font-heading text-base font-bold text-primary-foreground shadow-[0_16px_32px_-18px_rgba(20,90,170,0.85)] transition-transform hover:-translate-y-0.5"
        >
          <Video className="h-5 w-5" aria-hidden="true" />
          Start a call
        </button>

        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          Chrome or Edge · landmarks only, never video
        </p>
      </div>
    </div>
  );
}