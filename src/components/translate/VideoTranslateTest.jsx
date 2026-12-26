import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, FileVideo, Loader2, Upload } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { getModelStatus, translateRecording } from "@/lib/translate-fns";
import ModelStatusCard from "@/components/translate/ModelStatusCard";

const MAX_BYTES = 25 * 1024 * 1024;

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

function Result({ result }) {
  if (!result) return null;

  if (!result.ok) {
    return (
      <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-5">
        <p className="text-sm font-semibold text-foreground">No translation</p>
        <p className="mt-1 text-sm leading-relaxed text-foreground/90">{result.reason}</p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Nothing is guessed to fill the gap: this page shows what the backend actually returned.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="rounded-full bg-secondary px-2 py-1 font-mono uppercase tracking-[0.12em]">
          {result.frames} frames · {result.seconds}s
        </span>
        <span className="rounded-full bg-secondary px-2 py-1 font-mono uppercase tracking-[0.12em]">
          {(result.latencyMs / 1000).toFixed(1)}s
        </span>
        {result.modulesUsed.map((name) => (
          <span key={name} className="rounded-full bg-secondary px-2 py-1 font-mono uppercase tracking-[0.12em]">
            {name}
          </span>
        ))}
      </div>

      {result.translated ? (
        <p className="mt-3 font-heading text-[22px] leading-snug tracking-tight text-foreground">{result.sentence}</p>
      ) : (
        <p className="mt-3 text-sm leading-relaxed text-foreground">
          {result.reason || "The model could not read this clip, so it produced no sentence."}
        </p>
      )}

      {result.signs.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {result.signs.map((sign, index) => (
            <li
              key={`${sign.gloss}-${index}`}
              className="rounded-full border border-border px-2.5 py-1 text-xs font-semibold text-foreground"
            >
              {sign.gloss}
              <span className="ml-1.5 font-mono text-[10px] text-muted-foreground">
                {Math.round(sign.confidence * 100)}%
              </span>
            </li>
          ))}
        </ul>
      )}

      {Object.keys(result.quality).length > 0 && (
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          The authors&apos; published scores for this model:{" "}
          {Object.entries(result.quality)
            .map(([name, value]) => `${name} ${value}`)
            .join(" · ")}
          . Word overlap with a reference is low; treat the sentence as a draft, not as what was signed.
        </p>
      )}

      {result.warnings.length > 0 && (
        <ul className="mt-3 space-y-1.5 border-t border-border pt-3">
          {result.warnings.map((warning) => (
            <li key={warning} className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{warning}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function VideoTranslateTest() {
  const checkStatus = useServerFn(getModelStatus);
  const translate = useServerFn(translateRecording);

  const inputRef = useRef(null);
  const [status, setStatus] = useState(null);
  const [checking, setChecking] = useState(true);
  const [file, setFile] = useState(null);
  const [phase, setPhase] = useState("idle");
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState(null);

  const refresh = async () => {
    setChecking(true);
    try {
      setStatus(await checkStatus());
    } catch {
      setStatus({ configured: false, health: { reachable: false, reason: "the status could not be read" } });
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choose = (chosen) => {
    setNotice("");
    setResult(null);
    if (!chosen) return;
    if (chosen.size > MAX_BYTES) {
      setFile(null);
      setNotice(`That file is ${mb(chosen.size)}. The limit is 25 MB — trim the clip to a few seconds.`);
      return;
    }
    setFile(chosen);
  };

  const run = async () => {
    if (!file) return;
    setPhase("uploading");
    setNotice("");
    setResult(null);

    let fileUri;
    try {
      const uploaded = await base44.integrations.Core.UploadPrivateFile({ file });
      fileUri = uploaded?.file_uri;
    } catch {
      setPhase("idle");
      setNotice("The clip could not be uploaded.");
      return;
    }
    if (!fileUri) {
      setPhase("idle");
      setNotice("The clip could not be uploaded.");
      return;
    }

    setPhase("translating");
    try {
      const answer = await translate({
        data: { file_uri: fileUri, filename: file.name, contentType: file.type || "video/mp4" },
      });
      setResult(answer);
      if (answer?.notReady) refresh();
    } catch {
      setResult({ ok: false, reason: "The request to the backend failed before it answered." });
    } finally {
      setPhase("idle");
    }
  };

  const busy = phase !== "idle";

  return (
    <div className="mx-auto w-full max-w-[900px] px-4 py-10 sm:px-6 lg:px-8">
      <p className="eyebrow">Continuous ASL → English</p>
      <h1 className="mt-2 text-[30px] leading-tight tracking-tight text-foreground sm:text-[36px]">
        Upload a recording, read the translation
      </h1>
      <p className="mt-3 max-w-[62ch] text-sm leading-relaxed text-muted-foreground">
        A clip goes to the inference service, which reads it with a pretrained model and returns one English sentence.
        This is a test bench for the model, not an interpreter: the same model scores BLEU-4 1.64 on its authors&apos;
        own split, which means it is often fluent and sometimes wrong.
      </p>

      <div className="mt-6 space-y-4">
        <ModelStatusCard status={status} checking={checking} onCheck={refresh} />

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground">Your clip</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            5–10 seconds, one signer, head and hands in frame. MP4, MOV or WebM, under 25 MB.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="video/mp4,video/quicktime,video/webm,video/*"
              className="hidden"
              onChange={(event) => choose(event.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-border px-3 text-sm font-semibold text-foreground disabled:opacity-50"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Choose a clip
            </button>

            <button
              type="button"
              onClick={run}
              disabled={!file || busy}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-40"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {phase === "uploading" ? "Uploading…" : phase === "translating" ? "Reading the signs…" : "Translate"}
            </button>

            {file && (
              <span className="inline-flex items-center gap-2 rounded-xl bg-secondary px-3 py-2 text-xs text-foreground">
                <FileVideo className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="max-w-[220px] truncate">{file.name}</span>
                <span className="font-mono text-muted-foreground">{mb(file.size)}</span>
              </span>
            )}
          </div>

          {phase === "translating" && (
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              A 2B model on a cold GPU can take up to a minute. The page waits, then shows whatever the backend actually
              answered.
            </p>
          )}

          {notice && (
            <p className="mt-3 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-foreground">
              {notice}
            </p>
          )}
        </section>

        <Result result={result} />

        <p className="text-xs leading-relaxed text-muted-foreground">
          The clip is uploaded to private storage, read once by the inference service, and kept no longer than the
          request. Nothing is added to a training set from this page.
        </p>
      </div>
    </div>
  );
}