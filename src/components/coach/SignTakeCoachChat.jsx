import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import AgentMessage from "@/components/call/AgentMessage";
import CaptionPromptBar from "@/components/call/CaptionPromptBar";

const AGENT = "sign_take_coach";
const TITLE = "SignTake coach";

const QUICK = [
  { label: "Record my first take", ask: "Walk me through recording my first SignTake take, step by step." },
  { label: "What makes a good take?", ask: "What makes a take easy for the model to learn from? Give me the camera, light and hand rules." },
  { label: "A sign isn't read", ask: "One of my signs is not recognised during a call. What should I check, in order?" },
];

export default function SignTakeCoachChat({ roomCode }) {
  const { isAuthenticated, isLoadingAuth, navigateToLogin } = useAuth();
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef(null);

  useEffect(() => {
    if (isLoadingAuth || !isAuthenticated) return undefined;

    let alive = true;
    let unsubscribe = () => {};

    (async () => {
      try {
        const found = await base44.agents.listConversations({ agent_name: AGENT });
        const list = Array.isArray(found) ? found : found?.items || [];
        const active =
          list.find((item) => item?.metadata?.name === TITLE) ||
          (await base44.agents.createConversation({
            agent_name: AGENT,
            metadata: { name: TITLE, description: "Learning to record takes" },
          }));

        if (!alive) return;
        setConversation(active);
        setMessages(active.messages || []);
        unsubscribe = base44.agents.subscribeToConversation(active.id, (data) => setMessages(data.messages || []));
      } catch {
        if (alive) setError("The coach could not start. Try again in a moment.");
      }
    })();

    return () => {
      alive = false;
      unsubscribe();
    };
  }, [isLoadingAuth, isAuthenticated]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, busy]);

  const send = async ({ text }) => {
    if (!conversation) return;
    setBusy(true);
    setError("");
    const content = roomCode ? `${text}\n\n(I am in a live call right now, room ${roomCode}.)` : text;
    try {
      await base44.agents.addMessage(conversation, { role: "user", content });
    } catch {
      setError("That message did not go through. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (!isLoadingAuth && !isAuthenticated) {
    return (
      <div className="px-5 py-8 text-center">
        <p className="text-sm leading-relaxed text-muted-foreground">
          The coach keeps your recorded takes in mind, so it needs your account. Sign in to ask it.
        </p>
        <button
          type="button"
          onClick={() => navigateToLogin()}
          className="mt-4 h-9 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"
        >
          Sign in
        </button>
      </div>
    );
  }

  const pending = busy || (messages.length > 0 && messages[messages.length - 1].role === "user");

  return (
    <div className="flex max-h-[62vh] flex-col">
      <div className="min-h-[180px] flex-1 space-y-3 overflow-y-auto px-5 py-4">
        {messages.length === 0 && (
          <p className="rounded-2xl bg-secondary/50 px-3.5 py-3 text-sm leading-relaxed text-muted-foreground">
            A take is two seconds of one sign, kept as hand coordinates only. Ask me how to record one, what the
            camera should see, or why a sign is not being read.
          </p>
        )}

        {messages.map((message, index) => (
          <AgentMessage key={message.id || index} message={message} runningLabel="checking your takes…" />
        ))}

        {pending && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            coaching…
          </div>
        )}

        {error && <p className="text-xs leading-relaxed text-sign">{error}</p>}
        <div ref={endRef} />
      </div>

      <div className="border-t border-border/70 px-5 pb-4 pt-3">
        <div className="mb-2.5 flex flex-wrap gap-1.5">
          {QUICK.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => send({ text: item.ask })}
              disabled={!conversation || busy}
              className="rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
            >
              {item.label}
            </button>
          ))}
        </div>
        <CaptionPromptBar
          onSend={send}
          allowFiles={false}
          label="Ask the SignTake coach"
          placeholder="Ask how to record a sign…"
        />
      </div>
    </div>
  );
}