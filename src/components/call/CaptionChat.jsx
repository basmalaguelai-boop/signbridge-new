import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import AgentMessage from "@/components/call/AgentMessage";
import CaptionPromptBar from "@/components/call/CaptionPromptBar";

const QUICK = [
  { label: "Explain the last line", ask: "Explain the last caption line in plain, simple words." },
  {
    label: "Clean up the captions",
    ask: "Rewrite the recent captions as clear, correct sentences without changing what was said.",
  },
  { label: "Summarize the call", ask: "Summarize the call so far in three short bullet points." },
];

export default function CaptionChat({ roomCode, lines }) {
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
        const found = await base44.agents.listConversations({ agent_name: "caption_assistant" });
        const list = Array.isArray(found) ? found : found?.items || [];
        const existing = roomCode
          ? list.find((item) => item?.metadata?.roomCode === roomCode)
          : list.find((item) => !item?.metadata?.roomCode);

        const active =
          existing ||
          (await base44.agents.createConversation({
            agent_name: "caption_assistant",
            metadata: {
              name: roomCode ? `Captions · room ${roomCode}` : "Caption assistant",
              roomCode: roomCode || "",
            },
          }));

        if (!alive) return;
        setConversation(active);
        setMessages(active.messages || []);
        unsubscribe = base44.agents.subscribeToConversation(active.id, (data) => setMessages(data.messages || []));
      } catch {
        if (alive) setError("The caption assistant could not start. Try again in a moment.");
      }
    })();

    return () => {
      alive = false;
      unsubscribe();
    };
  }, [isLoadingAuth, isAuthenticated, roomCode]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, busy]);

  const withContext = (text) => {
    if (roomCode) return `${text}\n\n(Call room ${roomCode} — read the latest captions from that room before answering.)`;
    if (lines.length === 0) return text;
    const recent = lines
      .slice(-6)
      .map((line) => `${line.source === "sign" ? "signed" : "spoken"}: ${line.text}`)
      .join("\n");
    return `${text}\n\nRecent captions:\n${recent}`;
  };

  const send = async ({ text, files }) => {
    if (!conversation) return;
    setBusy(true);
    setError("");
    try {
      const urls = await Promise.all(
        files.map(async (file) => {
          const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
          return file_url;
        }),
      );
      const content = withContext(text) || "Please look at the attachment I just sent.";
      await base44.agents.addMessage(conversation, { role: "user", content, file_urls: urls });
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
          The caption assistant runs on your own account. Sign in to ask it about the captions of this call.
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
            The captions of a call are rough on purpose, one word at a time. Ask me what a line means, or have the
            recent lines rewritten as clear sentences.
          </p>
        )}

        {messages.map((message, index) => (
          <AgentMessage key={message.id || index} message={message} />
        ))}

        {pending && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            reading the captions…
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
              onClick={() => send({ text: item.ask, files: [] })}
              disabled={!conversation || busy}
              className="rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
            >
              {item.label}
            </button>
          ))}
        </div>
        <CaptionPromptBar onSend={send} />
      </div>
    </div>
  );
}