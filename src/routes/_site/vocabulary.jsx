import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { LogIn } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { loadModel } from "@/lib/classifier";
import { readLearned } from "@/lib/learnedModel";
import { SIGN_COUNT } from "@/lib/signPoses";
import { LETTERS } from "@/lib/letters";
import SignTable from "@/components/vocabulary/SignTable";
import AddSignRecorder from "@/components/vocabulary/AddSignRecorder";
import TrainPanel from "@/components/vocabulary/TrainPanel";

export const Route = createFileRoute("/_site/vocabulary")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Vocabulary — what SignBridge reads and signs" },
      {
        name: "description",
        content: "The signs the camera reads, the whole alphabet it can spell, the words Nour signs, and how to record a new one.",
      },
    ],
  }),
  component: VocabularyPage,
});

function VocabularyPage() {
  const { user, isAuthenticated, isLoadingAuth, navigateToLogin } = useAuth();

  const [model, setModel] = useState(null);
  const [modelError, setModelError] = useState("");
  const [takesByLabel, setTakesByLabel] = useState({});
  const [learned, setLearned] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setLearned(readLearned());
  }, [refreshKey]);

  useEffect(() => {
    let alive = true;
    loadModel()
      .then((loaded) => {
        if (alive) setModel(loaded);
      })
      .catch((error) => {
        if (alive) setModelError(error?.message || "model.json could not be loaded.");
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    base44.entities.SignTake.aggregate({ groupBy: "label" })
      .then((result) => {
        if (!alive) return;
        const counts = {};
        (result?.rows || []).forEach((row) => {
          counts[row.label] = row.count || 0;
        });
        setTakesByLabel(counts);
      })
      .catch(() => {
        /* the table still works without take counts */
      });
    return () => {
      alive = false;
    };
  }, [refreshKey]);

  const modelLabels = model?.labels || [];
  const learnedLabels = (learned?.words || []).map((word) => word.label);
  const labels = [...modelLabels, ...learnedLabels.filter((label) => !modelLabels.includes(label))];
  const accuracyByLabel = {};
  (model?.accuracy || []).forEach((entry) => {
    if (entry?.accuracy != null) accuracyByLabel[entry.label] = entry.accuracy;
  });

  const untrained = Object.keys(takesByLabel).filter((label) => !labels.includes(label));

  return (
    <div className="mx-auto w-full max-w-[1000px] px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <header>
        <p className="eyebrow">Vocabulary</p>
        <h1 className="mt-3 text-3xl font-semibold leading-tight text-foreground sm:text-[40px]">
          {labels.length || 13} signs the camera reads, the whole alphabet, and {SIGN_COUNT} words Nour signs.
        </h1>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
          Every sign the classifier knows, with the accuracy measured in the notebook. Anything outside this list can
          still be signed and read one letter at a time in spelling mode, which reaches every word of the language.
          Record a word a few times, press Train, and it starts being recognised on this device.
        </p>
      </header>

      <div className="mt-6 rounded-2xl border border-sign/40 bg-sign/10 p-4 text-sm leading-relaxed text-foreground/80">
        The model shipped with this build is a starter: its weights come from hand-authored hand shapes, not from
        recordings. So there is no held-out accuracy to show yet, and the starter rows read “not measured”. Two ways to
        fix that: replace
        <span className="font-mono text-xs text-foreground"> model.json </span>
        with the notebook export, or record words below and train them on this device.
      </div>

      {modelError && (
        <p className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-foreground">
          {modelError}
        </p>
      )}

      <div className="mt-6">
        <SignTable
          labels={labels}
          takesByLabel={takesByLabel}
          accuracyByLabel={accuracyByLabel}
          learnedLabels={learnedLabels}
        />
      </div>

      <section className="mt-6 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-semibold text-foreground">The alphabet, read in “Spell A–Z” mode</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {SIGN_COUNT} everyday words are signed as whole signs by Nour, and everything outside that list is spelled
          letter by letter. On the camera side the same letters are read one at a time, so any word can be written —
          slowly, but without a limit on the vocabulary.
        </p>
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {LETTERS.map((letter) => (
            <li
              key={letter}
              className="grid h-8 w-8 place-items-center rounded-lg border border-border bg-secondary/60 font-mono text-xs text-foreground"
            >
              {letter}
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-6">
        <TrainPanel model={model} learned={learned} onTrained={() => setRefreshKey((key) => key + 1)} />
      </div>

      {untrained.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold text-foreground">Recorded, not trained yet</h2>
          <ul className="mt-3 space-y-2">
            {untrained.map((label) => (
              <li
                key={label}
                className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3 text-sm"
              >
                <span className="font-mono tracking-[0.1em] text-foreground">{label}</span>
                <span className="text-xs text-muted-foreground">
                  {takesByLabel[label]} take{takesByLabel[label] === 1 ? "" : "s"} · waiting for a retrain
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-10 border-t border-border pt-8">
        {isLoadingAuth ? (
          <p className="text-sm text-muted-foreground">Checking your session…</p>
        ) : isAuthenticated ? (
          <AddSignRecorder ownerEmail={user?.email} onSaved={() => setRefreshKey((key) => key + 1)} />
        ) : (
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground">Add a sign</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
              Recording takes belongs to a person, so it needs an account. Joining a call never does.
            </p>
            <button
              type="button"
              onClick={navigateToLogin}
              className="mt-4 flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Sign in to add a sign
            </button>
          </section>
        )}
      </div>
    </div>
  );
}