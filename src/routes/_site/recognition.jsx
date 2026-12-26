import { createFileRoute } from "@tanstack/react-router";
import { getRecognitionOverview } from "@/lib/recognition-fns";
import { CATEGORIES, TOTAL_ENTRIES } from "@/lib/asl/vocabulary";
import { useAuth } from "@/lib/AuthContext";
import StatCard from "@/components/recognition/StatCard";
import KnowledgeBrowser from "@/components/recognition/KnowledgeBrowser";
import CorrectionForm from "@/components/recognition/CorrectionForm";
import CorrectionQueue from "@/components/recognition/CorrectionQueue";
import ConversationTest from "@/components/recognition/ConversationTest";

export const Route = createFileRoute("/_site/recognition")({
  // Who may see the performance figures depends on the signed-in user, so this
  // page resolves in the browser rather than in cached HTML.
  ssr: false,
  loader: () => getRecognitionOverview(),
  head: () => ({
    meta: [
      { title: "Recognition & knowledge base — SignBridge" },
      {
        name: "description",
        content: "What SignBridge can read, what it cannot, and the measured numbers behind both.",
      },
    ],
  }),
  component: RecognitionDashboard,
});

const OPERATIONAL = [
  "Hand landmarks read in the browser (MediaPipe, on-device), both hands at once.",
  "Continuous windowed recognition: a 96-frame window goes to the trained model and comes back as timed signs, each with a confidence.",
  "Sign boundaries, transition rejection and repeat suppression in the CTC decoder — no stopping after each word.",
  "Left-handed signers mirrored into the same space, and signing speed normalised away.",
  "ASL-aware interpretation of the gloss sequence into one natural English sentence, with uncertain glosses kept visible.",
  "Correction intake with explicit consent, and a human review queue.",
];

const NEEDS_DATA = [
  "Trained weights: the inference service (ml-backend/) ships with none until a licensed dataset is ingested and trained.",
  "Dataset ingestion, one adapter per dataset (ASL Citizen, WLASL, How2Sign, OpenASL, ASL-LEX 2.0, Google Fingerspelling, ASL STEM Wiki), each behind its own licence acceptance.",
  "Validation on unseen signers, lighting, camera angles and signing speeds.",
];

const EXPERIMENTAL = [
  "The bundled on-device fallback: 13 hand-authored whole signs, used only when the trained model is not connected.",
  "Fingerspelling: read from hand-authored letter references, improved by teaching the camera.",
  "Sentence construction from rough glosses: an LLM layer, so it can misread an unclear gloss.",
  "Facial grammar: questions, negation and role shift are resolved from glosses, not from the face.",
  "Anything medical or emergency: never treated as reliable without a human interpreter.",
];

function Section({ title, eyebrow, items, tone }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <p className="eyebrow">{eyebrow}</p>
      <h3 className="mt-1 font-heading text-base text-foreground">{title}</h3>
      <ul className="mt-3 space-y-2">
        {items.map((item) => (
          <li key={item} className="flex gap-2 text-[12px] leading-relaxed text-muted-foreground">
            <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${tone}`} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RecognitionDashboard() {
  const overview = Route.useLoaderData();
  const { user } = useAuth();

  const count = (status) => overview.status.find((row) => row.status === status)?.count || 0;
  const total = overview.status.reduce((sum, row) => sum + (row.count || 0), 0);
  const deployed = overview.models.find((model) => model.status === "deployed");
  const health = overview.backend?.health || null;
  const categoryCount = Object.fromEntries(overview.categories.map((row) => [row.category, row.count]));

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8">
      <header className="max-w-3xl">
        <p className="eyebrow">Administration</p>
        <h1 className="mt-2 font-heading text-3xl text-foreground sm:text-4xl">Recognition & knowledge base</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Every number here is measured from stored readings or read from the stored knowledge base. Where nothing has
          been measured yet, the page says so rather than showing an estimate.
        </p>
      </header>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Signs in the base" value={total || TOTAL_ENTRIES} hint="glosses the app knows about" />
        <StatCard label="Validated" value={count("validated")} tone="good" hint="confirmed on annotated data" />
        <StatCard label="Experimental" value={count("experimental")} tone="warn" hint="readable, not validated" />
        <StatCard label="No data" value={count("unsupported")} hint="vocabulary awaiting training data" />
        <StatCard
          label="Median latency"
          value={overview.performance?.medianLatencyMs != null ? `${overview.performance.medianLatencyMs} ms` : "—"}
          hint={overview.performance ? `${overview.performance.samples} readings logged` : "admin sign-in required"}
        />
        <StatCard label="Corrections waiting" value={overview.pendingCorrections} hint="submitted by signers" />
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-3xl border border-border bg-card p-5">
          <p className="eyebrow">Model</p>
          <h2 className="mt-1 font-heading text-lg text-foreground">
            {deployed ? `${deployed.name} · ${deployed.version}` : "No model version recorded"}
          </h2>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Status</dt>
              <dd className="mt-1 text-foreground">{deployed?.status || "not deployed"}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Held-out accuracy</dt>
              <dd className="mt-1 text-foreground">
                {typeof deployed?.accuracy === "number" ? `${(deployed.accuracy * 100).toFixed(1)}%` : "not measured"}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Sentence score</dt>
              <dd className="mt-1 text-foreground">
                {typeof deployed?.sentenceAccuracy === "number" ? deployed.sentenceAccuracy.toFixed(2) : "not measured"}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Datasets</dt>
              <dd className="mt-1 text-foreground">{deployed?.datasets || "none imported"}</dd>
            </div>
          </dl>
          {deployed?.notes && <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{deployed.notes}</p>}

          <div className="mt-5 rounded-2xl border border-dashed border-border bg-secondary/40 p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Trained model</p>
            <p className="mt-1 text-sm text-foreground">
              {health?.ready
                ? `Serving ${health.model || "the model"} · ${health.vocabulary || 0} signs · ${overview.backend.url}`
                : overview.backend?.configured
                  ? `Connected to ${overview.backend.url}, not serving${health?.reason ? ` — ${health.reason}` : ""}`
                  : "Not connected — readings come from the bundled on-device model only"}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              The deployable service lives in <span className="font-mono">ml-backend/</span>: FastAPI, a temporal
              CTC model over 21 landmarks per hand, dataset ingestion and training scripts, a Dockerfile. Deploy it,
              then set ASL_INFERENCE_URL and ASL_INFERENCE_KEY in the app's secrets. It reports itself not ready until
              trained weights exist, and this page repeats that rather than showing a number.
            </p>
          </div>
        </section>

        <section className="rounded-3xl border border-border bg-card">
          <div className="border-b border-border px-5 py-4">
            <p className="eyebrow">Coverage</p>
            <h2 className="mt-1 font-heading text-lg text-foreground">By category</h2>
          </div>
          <ul className="max-h-[300px] divide-y divide-border overflow-y-auto">
            {CATEGORIES.map((category) => (
              <li key={category.id} className="flex items-center justify-between gap-3 px-5 py-2">
                <span className="text-[13px] text-foreground">{category.label}</span>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">{categoryCount[category.id] || 0}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {overview.performance && (
        <section className="mt-4 rounded-3xl border border-border bg-card p-5">
          <p className="eyebrow">Measured on real use</p>
          <h2 className="mt-1 font-heading text-lg text-foreground">Reading quality</h2>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <StatCard label="Readings" value={overview.performance.samples} />
            <StatCard label="Accepted" value={overview.performance.accepted} tone="good" />
            <StatCard label="Uncertain" value={overview.performance.uncertain} tone="warn" />
            <StatCard label="Unsupported" value={overview.performance.unsupported} />
          </div>
          <div className="mt-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Most often misread</p>
            {overview.performance.misread.length === 0 ? (
              <p className="mt-2 text-xs text-muted-foreground">No uncertain reading has been logged yet.</p>
            ) : (
              <ul className="mt-2 flex flex-wrap gap-2">
                {overview.performance.misread.map((item) => (
                  <li key={item.gloss} className="rounded-full border border-border px-2.5 py-1 font-mono text-[11px] text-foreground">
                    {item.gloss} <span className="text-muted-foreground">×{item.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      <div className="mt-4">
        <KnowledgeBrowser />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <CorrectionForm />
        {overview.isAdmin ? (
          <CorrectionQueue />
        ) : (
          <section className="rounded-3xl border border-border bg-card p-5">
            <p className="eyebrow">Corrections</p>
            <h2 className="mt-1 font-heading text-lg text-foreground">Review queue</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Only an administrator can validate a correction. {user ? "Your account is not an admin." : "Sign in with an admin account to review submissions."}
            </p>
          </section>
        )}
      </div>

      <div className="mt-4">
        <ConversationTest />
      </div>

      <div className="mt-10">
        <p className="eyebrow">Honest status</p>
        <h2 className="mt-1 font-heading text-2xl text-foreground">What works, what needs data</h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <Section eyebrow="Operational" title="Working today" items={OPERATIONAL} tone="bg-sign" />
          <Section eyebrow="Needs training data" title="Not built yet" items={NEEDS_DATA} tone="bg-amber-500" />
          <Section eyebrow="Experimental" title="Use with care" items={EXPERIMENTAL} tone="bg-muted-foreground" />
        </div>
        <p className="mt-4 max-w-3xl text-xs leading-relaxed text-muted-foreground">
          SignBridge is not a sign language interpreter and does not replace a qualified one. Recognition is on-device
          and experimental; the interpretation layer can only be as clear as the glosses it is given.
        </p>
      </div>
    </div>
  );
}