import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, Languages, Loader2 } from "lucide-react";
import { interpretSigns } from "@/lib/recognition-fns";
import { useAuth } from "@/lib/AuthContext";

// English only in this phase: the effort belongs in recognising what was signed,
// not in translating the result again, so the panel offers no other output.
const ENGLISH = { id: "en", label: "English", dir: "ltr" };

const SAFETY_NOTE = {
  medical: "Health topic — this reading is not reliable enough to act on. Use a qualified interpreter.",
  emergency: "Emergency — do not rely on this reading. Call emergency services and get a human interpreter.",
};

// Translated subtitles for the signed side of the call.
//
// The recogniser produces glosses; this panel turns them into one sentence of
// meaning and shows it in the reader's own language, keeping every uncertain
// gloss and every safety caveat visible.
export default function TranslationPanel({ lines = [], confidence = null, roomCode = "" }) {
  const interpret = useServerFn(interpretSigns);
  const { isAuthenticated, isLoadingAuth, navigateToLogin } = useAuth();

  const [result, setResult] = useState(null);
  const [state, setState] = useState("idle"); // idle | reading | error
  const [error, setError] = useState("");
  const historyRef = useRef([]);

  const signed = lines.filter((line) => line.source === "sign");
  const signature = signed.map((line) => line.text).join(" · ");

  useEffect(() => {
    if (!isAuthenticated || !signature) return undefined;

    const timer = setTimeout(async () => {
      setState("reading");
      setError("");
      try {
        const next = await interpret({
          data: {
            lines: signed.slice(-6).map((line) => ({ text: line.text, confidence: confidence ?? undefined })),
            language: ENGLISH.id,
            context: historyRef.current.slice(-3),
          },
        });
        setResult(next);
        if (next.sentence) historyRef.current = [...historyRef.current, next.sentence].slice(-4);
        setState("idle");
      } catch (interpretError) {
        setState("error");
        setError(interpretError?.message || "The sentence could not be built.");
      }
    }, 900);

    return () => clearTimeout(timer);
    // `signature` stands in for the lines: it only changes when the glosses do.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, isAuthenticated]);

  const active = ENGLISH;

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <Languages className="h-4 w-4 text-sign" aria-hidden="true" />
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Live translation</p>
        </div>
        <span className="rounded-full bg-sign/12 px-2.5 py-1 text-[11px] font-semibold text-foreground">English</span>
      </div>

      <div className="px-4 py-4 sm:px-5">
        {!isAuthenticated && !isLoadingAuth && (
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs text-muted-foreground">Sign in to have signs translated into English.</p>
            <button
              type="button"
              onClick={navigateToLogin}
              className="rounded-full border border-border px-3 py-1 text-[11px] font-semibold text-foreground hover:bg-secondary"
            >
              Sign in
            </button>
          </div>
        )}

        {isAuthenticated && !signature && (
          <p className="text-xs leading-relaxed text-muted-foreground">
            The signed side of the call appears here as an English sentence, as it is signed.
          </p>
        )}

        {isAuthenticated && signature && (
          <>
            {state === "reading" && !result && (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Building the sentence…
              </p>
            )}

            {result && (
              <div dir={active.dir} className={active.dir === "rtl" ? "text-right" : ""}>
                <p className="caption-text">{result.translation || result.sentence}</p>
              </div>
            )}

            {result?.uncertain?.length > 0 && (
              <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                <AlertTriangle className="h-3 w-3 text-amber-600" aria-hidden="true" />
                unsure of
                {result.uncertain.map((gloss) => (
                  <span key={gloss} className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-700">
                    {gloss}
                  </span>
                ))}
              </p>
            )}

            {result?.alternatives?.length > 0 && (
              <ul className="mt-2 space-y-1">
                {result.alternatives.map((alternative) => (
                  <li key={alternative.text} className="text-[11px] leading-relaxed text-muted-foreground">
                    <span className="font-semibold text-foreground">or:</span> {alternative.text}
                  </li>
                ))}
              </ul>
            )}

            {result && SAFETY_NOTE[result.safety] && (
              <p className="mt-2 rounded-xl border border-destructive/30 bg-destructive/5 px-2.5 py-2 text-[11px] leading-relaxed text-destructive">
                {SAFETY_NOTE[result.safety]}
              </p>
            )}

            <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground/80">
              A reading, not an interpretation. If it is unclear, sign it again or spell it.
              {roomCode ? ` Room ${roomCode}.` : ""}
            </p>
          </>
        )}

        {state === "error" && <p className="mt-2 text-[11px] text-destructive">{error}</p>}
      </div>
    </section>
  );
}