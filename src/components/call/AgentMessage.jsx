import ReactMarkdown from "react-markdown";
import { cn } from "@/lib/utils";

const MARKDOWN = {
  p: ({ children }) => <p className="m-0">{children}</p>,
  ul: ({ children }) => <ul className="m-0 list-disc space-y-1 pl-4">{children}</ul>,
  ol: ({ children }) => <ol className="m-0 list-decimal space-y-1 pl-4">{children}</ol>,
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
};

export default function AgentMessage({ message, runningLabel = "reading the captions…" }) {
  const isUser = message.role === "user";
  const running = (message.tool_calls || []).some(
    (call) => !["completed", "success", "failed", "error"].includes(call.status),
  );

  if (!message.content && !running) return null;

  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[88%] space-y-2 rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
          isUser ? "bg-primary/20 text-foreground" : "bg-secondary/60 text-foreground",
        )}
      >
        {isUser ? (
          <p className="whitespace-pre-line">{message.content}</p>
        ) : (
          message.content && (
            <div className="space-y-2">
              <ReactMarkdown components={MARKDOWN}>{message.content}</ReactMarkdown>
            </div>
          )
        )}
        {running && (
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-sign">{runningLabel}</p>
        )}
      </div>
    </div>
  );
}