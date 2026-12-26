import { createFileRoute, Link } from "@tanstack/react-router";
import { ASL_SOURCE } from "@/lib/aslGestures";

export const Route = createFileRoute("/_site/submission")({
  head: () => ({
    meta: [
      { title: "SignBridge — hackathon write-up" },
      {
        name: "description",
        content:
          "SignBridge at the Veritas AI International High School Hackathon 2026: the problem, what we built, what we added, how it works, results, and every source we used.",
      },
    ],
  }),
  component: SubmissionPage,
});

const SECTIONS = [
  {
    id: "problem",
    title: "The problem",
    body: [
      "A deaf signer and a hearing speaker cannot talk to each other directly on a video call. One of them has to type, or someone has to interpret, and a qualified sign language interpreter is rarely available at short notice and rarely free.",
      "Captions help one direction only: the hearing person's speech reaches the deaf person as text, and nothing comes back. The deaf person ends up reading someone else's conversation instead of taking part in it.",
    ],
  },
  {
    id: "built",
    title: "What we built",
    body: [
      "SignBridge is a video call where both directions work. On the deaf side the camera reads the signer's hand and turns it into words: 13 core signs, plus letter-by-letter spelling for any other word. On the hearing side the microphone listens, and the words appear on the deaf person's screen as sign language, animated by Nour, our mascot.",
      "Everything both people say lands in one shared caption stream, so the call reads as one conversation. An assistant can be asked to explain a rough line or rewrite the last minute of captions as clear sentences.",
      "Nothing leaves the device as video. The camera is read by a hand model running in the browser, and only hand coordinates are kept.",
    ],
  },
  {
    id: "added",
    title: "What we added",
    body: [
      "A vocabulary the user can extend during a call: the SignTake recorder takes 30 short recordings of a new sign and trains it on the spot, on that device, without sending anything to a server.",
      "Letter handshapes taken from real recordings instead of drawn by hand. Our first alphabet was a set of poses we wrote by eye, and it confused letters that look alike. It is now built from a public A to Z hand gesture dataset on GitHub: 200 recorded hands per letter, averaged into one shape per letter, and matched in either hand orientation.",
      "A mascot that signs: speech on one side becomes a queue of words that Nour animates, at a speed the deaf person chooses, with fingerspelling for words outside the vocabulary.",
    ],
  },
  {
    id: "how",
    title: "How it works",
    body: [
      "Hand reading: the MediaPipe hand landmarker gives 21 points per hand in the browser. Each hand becomes 42 numbers, measured from the wrist and divided by the hand's own size, so distance to the camera does not change the shape. A letter is accepted only when it sits inside that letter's own radius, half the distance to the closest lookalike letter; a near tie is refused and shown as \"letter?\" instead of guessed.",
      "Speech: the browser transcribes the hearing person's microphone, the transcript is written to the room's caption stream, and the deaf person's screen turns those words into animated signs.",
      "The room itself is a small record with a six-character code holding the two WebRTC descriptions, so the call connects peer to peer with no account needed to join.",
    ],
  },
  {
    id: "results",
    title: "Results",
    body: [
      `The alphabet is grounded in ${ASL_SOURCE.takes.toLocaleString("en-US")} recorded hands from the public dataset, 200 per letter, one averaged shape per letter. Each letter is also matched against its mirror image, so either hand works.`,
      "The reader shows what it sees with its distance and confidence, and refuses rather than guessing when two letters are close: the refusal is the feature that makes spelling usable.",
      "Honest limit: we have not yet measured accuracy on a held-out set of real webcam hands from different people and lighting. We report no accuracy number, because a number we have not measured would be made up. Measuring it is the first thing we do next.",
    ],
  },
  {
    id: "next",
    title: "What we'd do next",
    body: [
      "Record a held-out test set: five takes per letter from several people, different rooms and lighting, and publish per-letter accuracy and the confusion pairs we expect (R and U, M and N).",
      "Move from letters to whole words with motion, which needs a sequence model rather than a single handshape.",
      "Test with Deaf users, and pay a Deaf consultant for the vocabulary and the mascot's signing, which is the only way this stays honest.",
    ],
  },
];

const SOURCES = [
  {
    name: `${ASL_SOURCE.name} (A to Z hand gesture dataset)`,
    what: "The letter handshapes: 5,200 recorded hands, 200 per letter, averaged into one prototype per letter.",
    url: ASL_SOURCE.url,
  },
  {
    name: "MediaPipe Hand Landmarker",
    what: "The on-device model that turns a webcam frame into 21 hand landmarks. Runs in the browser, no upload.",
    url: "https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker",
  },
  {
    name: "Web Speech API",
    what: "The browser's own speech recognition, used to transcribe the hearing person's side.",
    url: "https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API",
  },
  {
    name: "Base44",
    what: "Platform: hosting, the call room and caption records, and the AI agent behind the caption assistant.",
    url: "https://base44.com",
  },
  {
    name: "Nour, the mascot",
    what: "Drawn by us on a canvas in this codebase. No external artwork.",
    url: null,
  },
  {
    name: "AI tools used",
    what: "The app was built with Base44's AI builder, and the caption assistant runs on a hosted language model at call time. No other tool generated the code or the data.",
    url: null,
  },
];

function Panel({ id, title, children }) {
  return (
    <section id={id} className="panel p-6 sm:p-8">
      <h2 className="font-heading text-xl font-semibold text-foreground sm:text-2xl">{title}</h2>
      <div className="mt-4 space-y-3">{children}</div>
    </section>
  );
}

function SubmissionPage() {
  return (
    <div className="mx-auto w-full max-w-[900px] px-4 py-10 sm:px-6 lg:px-8">
      <header>
        <p className="eyebrow">Veritas AI International High School Hackathon 2026</p>
        <h1 className="mt-3 font-heading text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          SignBridge
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          One sentence: a video call where a deaf signer's hands become words and a hearing person's words become
          signs, so the two of them can talk to each other without an interpreter in the room.
        </p>
        <dl className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-border bg-card px-4 py-3">
            <dt className="eyebrow">Track</dt>
            <dd className="mt-1 text-sm font-semibold text-foreground">AI + Languages</dd>
          </div>
          <div className="rounded-2xl border border-border bg-card px-4 py-3">
            <dt className="eyebrow">Made with</dt>
            <dd className="mt-1 text-sm font-semibold text-foreground">MediaPipe, Web Speech, Base44</dd>
          </div>
          <div className="rounded-2xl border border-border bg-card px-4 py-3">
            <dt className="eyebrow">Team</dt>
            <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Names, emails and schools go on the submission form.
            </dd>
          </div>
        </dl>
      </header>

      <div className="mt-8 space-y-4">
        {SECTIONS.map((section) => (
          <Panel key={section.id} id={section.id} title={section.title}>
            {section.body.map((paragraph) => (
              <p key={paragraph.slice(0, 40)} className="text-sm leading-relaxed text-muted-foreground">
                {paragraph}
              </p>
            ))}
          </Panel>
        ))}

        <Panel id="worked" title="What did not work">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Our first alphabet was hand-drawn: poses written by eye and matched against the camera. Letters that look
            alike collapsed into each other, and a hand we had never taught was read as the nearest thing we knew
            instead of being refused. Replacing the drawn poses with averaged real recordings, and adding a radius
            plus a refusal band, is what made spelling worth using.
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Reading two hands at once for the alphabet was also unstable in a real call: hands cross, one leaves the
            frame, and the reading flickers. One hand per letter is what we kept.
          </p>
        </Panel>

        <Panel id="sources" title="Sources and credits">
          <ul className="space-y-3">
            {SOURCES.map((source) => (
              <li key={source.name} className="rounded-xl border border-border/70 bg-secondary/40 px-4 py-3">
                <p className="text-sm font-semibold text-foreground">{source.name}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{source.what}</p>
                {source.url && (
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mt-1 inline-block break-all font-mono text-[11px] text-sign underline decoration-sign/40 underline-offset-2"
                  >
                    {source.url}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <p className="mt-8 text-xs leading-relaxed text-muted-foreground">
        SignBridge is a prototype, not an interpreter. The working app is the code in this project:{" "}
        <Link to="/" className="text-foreground underline decoration-border underline-offset-2">
          open the call screen
        </Link>{" "}
        or{" "}
        <Link to="/vocabulary" className="text-foreground underline decoration-border underline-offset-2">
          see the vocabulary
        </Link>
        .
      </p>
    </div>
  );
}