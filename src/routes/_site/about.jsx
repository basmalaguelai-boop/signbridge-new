import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_site/about")({
  head: () => ({
    meta: [
      { title: "About SignBridge — what it does, where it fails" },
      {
        name: "description",
        content:
          "The problem, how the hand-landmark AI works, where it fails, the datasets and tools we credit, and the three limits we repeat on purpose.",
      },
    ],
  }),
  component: AboutPage,
});

const LIMITS = [
  "13 whole signs and a 26-letter alphabet: spelling reaches every word, but it is slow and it is not a full sign language.",
  "No grammar and no facial expression: we read hand landmarks only.",
  "Nour is a mascot standing in for a human signer. She is not one.",
];

const STEPS = [
  {
    title: "1 · Hands become numbers",
    body: "MediaPipe's HandLandmarker finds 21 points on each hand, on the device. Each hand is centred on its own wrist and divided by its own size, so distance from the camera stops mattering. Right hand x/y then left hand x/y gives 84 numbers per frame. No frame is uploaded, only landmarks.",
  },
  {
    title: "2 · A classifier reads the numbers",
    body: "p = softmax((x − mean) / std @ W + b), computed in plain JavaScript from a model.json file — no Python and no backend. A word is written only when 8 of the last 12 frames agree. Separately we measure how far the input sits from the nearest sign the model actually learned; past that distance we print “sign?” instead of a guess. The vocabulary is not fixed: the vocabulary page averages recorded takes into a prototype per word, in the browser, so a newly recorded sign is recognised on that device straight away.",
  },
  {
    title: "3 · The other direction is drawn, not filmed",
    body: "Speech becomes text with the browser's Web Speech API. Every word is then signed by Nour: her two hands are placed finger by finger from 21 landmark points per hand, one recorded frame at a time, at a speed the deaf user chooses. A dictionary of everyday words is signed as whole signs; anything outside it is fingerspelled letter by letter and labelled “(fingerspelled)”.",
  },
  {
    title: "4 · One sign, one sentence",
    body: "The signing side does not stop at the read vocabulary. A read sign opens the sentences that sign usually starts (HELLO offers “Hello, how are you?”), signs collect in a sentence until the user sends it, and a phrase board sends whole lines in one tap. On the camera side, the model reads 13 whole signs and any word can be spelled letter by letter in the spelling mode: nothing else is presented as recognition.",
  },
];

function AboutPage() {
  return (
    <div className="mx-auto w-full max-w-[880px] px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <header>
        <p className="eyebrow">About</p>
        <h1 className="mt-3 text-3xl font-semibold leading-tight text-foreground sm:text-[40px]">
          What SignBridge does, and what it does not.
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
          SignBridge is a competition prototype from a high-school team, in the AI + Languages track. It exists because a
          deaf student on a video call usually gets one half of the conversation. It is not a sign language interpreter
          and it does not replace a qualified interpreter — for anything that matters, book a real one.
        </p>
      </header>

      <section className="mt-8 rounded-2xl border border-sign/40 bg-sign/10 p-5">
        <h2 className="text-sm font-semibold text-sign">Three limits, repeated on purpose</h2>
        <ul className="mt-3 space-y-2">
          {LIMITS.map((limit) => (
            <li key={limit} className="flex gap-2.5 text-sm leading-relaxed text-foreground/80">
              <span aria-hidden="true" className="mt-2 h-1 w-1 shrink-0 rounded-full bg-sign" />
              {limit}
            </li>
          ))}
        </ul>
        <p className="mt-4 border-t border-sign/30 pt-3 text-sm leading-relaxed text-foreground/70">
          No deaf person has tested this build yet. What you see is our design intent, not a validated accessibility
          product.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-foreground">The problem</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
          Auto-captions transcribe the hearing side of a call, so the deaf student can read what was said. Their own
          reply has to be typed into a chat box, which is slow, drops their face and hands out of the conversation, and
          is useless when the point is to sign. The gap is one direction wide. SignBridge tries to close it with two small
          models and one honest vocabulary.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-foreground">How the AI works</h2>
        <div className="mt-4 space-y-3">
          {STEPS.map((step) => (
            <article key={step.title} className="rounded-2xl border border-border bg-card p-5">
              <h3 className="text-sm font-semibold text-foreground">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-foreground">Where it fails</h2>
        <ul className="mt-3 space-y-2.5 text-[15px] leading-relaxed text-muted-foreground">
          <li>• The bundled model is a starter: its weights come from hand-authored hand shapes, not from recordings. It shows the pipeline works; it is not accurate, and no accuracy is claimed for it.</li>
          <li>• Signs that differ by movement or by where the hand sits on the body collapse together in 84 numbers of hand position alone. ME and YOU differ by little more than tilt.</li>
          <li>• One hand out of frame, dark rooms and busy backgrounds break the landmark tracker before the classifier ever runs.</li>
          <li>• Both directions need good conditions: the deaf user must face the camera, and speech needs a quiet room and a browser with the Web Speech API.</li>
          <li>• Calls are peer-to-peer with public STUN only. Two tabs on one machine work; strict networks without a relay will not connect.</li>
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-foreground">What we store, and what we never store</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
          No personal data is collected and no account is needed to join a call. Video and audio are never recorded:
          they travel directly between the two browsers. What we keep is text — the call room's signalling data, the
          caption lines of a room, and, if a signed-in user adds a sign, the landmark numbers of each take. Landmarks
          describe the shape of a hand, not a face or a voice.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-foreground">Datasets, tools and credits</h2>
        <ul className="mt-3 space-y-2.5 text-[15px] leading-relaxed text-muted-foreground">
          <li>• <span className="text-foreground">MediaPipe HandLandmarker</span> (Google) for 21 hand landmarks per hand, running on the device.</li>
          <li>• A public hand-landmark dataset for training the classifier in the notebook; the export replaces <span className="font-mono text-xs text-foreground">model.json</span>.</li>
          <li>• <span className="text-foreground">WebRTC</span> for the peer-to-peer call; signalling goes through the database. No PeerJS in this build.</li>
          <li>• The browser <span className="text-foreground">Web Speech API</span> for speech to text.</li>
          <li>• Base44 for hosting, the database and the room records.</li>
        </ul>
      </section>

      <section className="mt-10 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-semibold text-foreground">The team</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          A high-school entry for an AI competition, AI + Languages track. Two people: one on the browser pipeline, one on
          the notebook and the data. Names and contact details belong here before submission.
        </p>
      </section>

      <section className="mt-6 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-semibold text-foreground">What the next version needs</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          A trained model with measured accuracy, enough recordings from Deaf signers to test it honestly, a relay
          server so calls survive strict networks, and — above all — a Deaf person driving the design instead of us
          guessing at it.
        </p>
      </section>
    </div>
  );
}