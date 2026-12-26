import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Sparkles } from "lucide-react";
import { organizeCaptions } from "@/lib/captionAgent";
import { useAuth } from "@/lib/AuthContext";

// A model call costs credits, so the assistant is asked at most this often while
// signs keep arriving.
const MIN_GAP_MS = 8000;
const WINDOW = 10;

export default function SentenceTranscript({ roomCode, lines, compact = false }) {
  const { isAuthenticated, isLoadingAuth, navigateToLogin } = useAuth();
  const organize = useServerFn(organizeCaptions);
  const [sentences, setSentences] = useState([]);
  const [state, setState] = useState("idle");
  const lastRunAt = useRef(0);
  const lastSignature = useRef("");
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const signed = lines.filter((line) => line.source === "sign");
  const signature = signed.map((line) => line.text).join("|");

  useEffect(() => {
    if (!roomCode || !signature || !isAuthenticated) return undefined;
    if (signature === lastSignature.current) return undefined;

    const wait = Math.max(0, MIN_GAP_MS - (Date.now() - lastRunAt.current));
    const timer = setTimeout(async () => {
      lastSignature.current = signature;
      lastRunAt.current = Date.now();
      setState("working");

      const recent = lines
        .filter((line) => line.source === "sign")
        .slice(-WINDOW)
        .map((line) => ({ source: "sign", text: line.text }));

      try {
        const result = await organize({ data: { roomCode, lines: recent } });
        if (!alive.current) return;
        if (result?.sentences?.length) setSentences(result.sentences);
        setState("idle");
      } catch {
        if (alive.current) setState("error");
      }
    }, wait);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, roomCode, isAuthenticated]);

  const working = state === "working";

  const statusBadge = (
    <span
      className={`flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold ${
        working
          ? "border-primary/50 bg-primary/15 text-foreground"
          : sentences.length
            ? "border-sign/50 bg-sign/10 text-foreground"
            : "border-border bg-secondary/60 text-muted-foreground"
      }`}
    >
      {working ? (
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
      ) : (
        <Sparkles className="h-3 w-3" aria-hidden="true" />
      )}
      {working ? "writing" : sentences.length ? "live" : "waiting"}
    </span>
  );

  return (
    <section className={compact ? "" : "rounded-2xl border border-border bg-card p-4 sm:p-5"}>
      {compact ? (
        <div className="flex justify-end">{statusBadge}</div>
      ) : (
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Full sentences</h2>
            <p className="mt-1 text-xs text-muted-foreground">the assistant joins the signs as they come</p>
          </div>
          {statusBadge}
        </div>
      )}

      {isLoadingAuth ? (
        <p className="mt-3 text-xs text-muted-foreground">Loading…</p>
      ) : !isAuthenticated ? (
        <div className="mt-3">
          <p className="text-xs leading-relaxed text-muted-foreground">
            The assistant writes full sentences on your own account. Sign in to have it read the signs of this call.
          </p>
          <button
            type="button"
            onClick={() => navigateToLogin()}
            className="mt-2.5 h-8 rounded-full bg-primary px-3 text-[11px] font-semibold text-primary-foreground"
          >
            Sign in
          </button>
        </div>
      ) : sentences.length === 0 ? (
        <p className="mt-3 rounded-xl border border-border bg-secondary/50 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
          {working
            ? "Reading the signs…"
            : "Nothing signed yet. The first signs become a complete sentence here, a few seconds after they are recognised."}
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {sentences.map((sentence, index) => (
            <li key={`${index}-${sentence}`} className="flex gap-2">
              <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-sign" aria-hidden="true" />
              <p className="text-[15px] leading-[1.5] text-foreground">{sentence}</p>
            </li>
          ))}
        </ul>
      )}

      {state === "error" && (
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
          The assistant could not answer just now. It tries again on the next sign.
        </p>
      )}

      <p className="mt-3 border-l-2 border-sign/60 pl-3 text-[11px] leading-relaxed text-muted-foreground">
        Written from the recognised signs only, never from what was not said.
      </p>
    </section>
  );
}