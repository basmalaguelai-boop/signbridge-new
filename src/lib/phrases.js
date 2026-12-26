// Everything a short call actually needs, so the 13 readable signs are not the
// whole vocabulary. A tap sends a full line; signing a word offers the
// sentences that word usually starts, so one sign becomes one sentence.

export const PHRASE_GROUPS = [
  {
    id: "open",
    label: "Open",
    phrases: [
      "Hello, good to see you.",
      "How are you?",
      "I'm fine, thank you.",
      "My name is…",
      "What is your name?",
      "Nice to meet you.",
    ],
  },
  {
    id: "needs",
    label: "I need",
    phrases: [
      "Please write it down.",
      "Please say it again.",
      "Slower, please.",
      "Can you type instead?",
      "I need help.",
      "One moment, please.",
    ],
  },
  {
    id: "answers",
    label: "Answer",
    phrases: ["Yes.", "No.", "OK, understood.", "Sorry, I didn't understand.", "Thank you very much."],
  },
  {
    id: "call",
    label: "The call",
    phrases: ["Can you see me?", "Your video is frozen.", "I use sign language.", "I need to go.", "Goodbye."],
  },
];

export const DEFAULT_SUGGESTIONS = ["Hello, how are you?", "My name is…", "I am deaf."];

// One line per sign the camera can read, so a single sign opens a full sentence.
const SUGGESTIONS = {
  HELLO: ["Hello, how are you?", "Hello, nice to meet you."],
  YES: ["Yes, that's right.", "Yes, please."],
  NO: ["No, thank you.", "No, I don't understand."],
  PLEASE: ["Please write it down.", "Please say it again."],
  THANKS: ["Thank you very much.", "Thank you, I'm fine."],
  SORRY: ["Sorry, I didn't understand.", "Sorry, please repeat."],
  HELP: ["I need help.", "Can you help me?"],
  MORE: ["Tell me more.", "One more time, please."],
  STOP: ["Please stop.", "Stop, I need to write."],
  OK: ["OK, understood.", "OK, let's continue."],
  ME: ["I am deaf.", "I use sign language."],
  YOU: ["Can you see me?", "Do you sign?"],
  NAME: ["My name is…", "What is your name?"],
};

export function suggestionsFor(text) {
  const words = (text || "").toUpperCase().split(/[^A-Z]+/).filter(Boolean);
  return SUGGESTIONS[words[words.length - 1]] || DEFAULT_SUGGESTIONS;
}