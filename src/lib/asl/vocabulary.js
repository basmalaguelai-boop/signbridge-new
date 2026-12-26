// The ASL knowledge base.
//
// This file is the vocabulary the app knows *about*, organised by category and
// difficulty. It is deliberately separate from what the app can recognise: a
// gloss being listed here never means the app can read it, and no sign is
// invented to fill a category. Status is derived from the recognition modules
// that actually exist:
//
//   validated   — confirmed on annotated data and a deployed model
//   experimental— the app can read or perform it, but not on unseen signers
//   unsupported — known vocabulary with no recognition data behind it yet
//
// The categories follow how a learner meets the language, from the manual
// alphabet and numbers up to multi-sign expressions. Adding a sign is one line.

import { EXTRA_SIGNS } from "@/lib/lexicon";

export const CATEGORIES = [
  {
    id: "fingerspelling",
    label: "Fingerspelling A–Z",
    difficulty: "core",
    blurb: "The manual alphabet. Read letter by letter, and taught on the device when a hand differs.",
  },
  {
    id: "numbers",
    label: "Numbers, time & quantities",
    difficulty: "core",
    blurb: "Counting, dates, times of day and amounts.",
  },
  {
    id: "greetings",
    label: "Greetings & introductions",
    difficulty: "core",
    blurb: "Opening a conversation and meeting someone.",
  },
  {
    id: "pronouns",
    label: "Pronouns & reference",
    difficulty: "core",
    blurb: "People and pointing, including the spatial reference ASL uses instead of he/she.",
  },
  {
    id: "verbs",
    label: "Common verbs",
    difficulty: "core",
    blurb: "The verbs most everyday sentences are built on.",
  },
  {
    id: "adjectives",
    label: "Common adjectives",
    difficulty: "core",
    blurb: "Describing things, people and how they feel.",
  },
  {
    id: "questions",
    label: "Questions & negation",
    difficulty: "core",
    blurb: "Question forms, yes/no answers and negation — in ASL these carry the eyebrows and head, not only the hands.",
  },
  {
    id: "family",
    label: "Family & relationships",
    difficulty: "everyday",
    blurb: "The people around a person.",
  },
  {
    id: "emotions",
    label: "Emotions & feelings",
    difficulty: "everyday",
    blurb: "Inner states, which ASL shows on the face as much as the hands.",
  },
  {
    id: "school",
    label: "School & education",
    difficulty: "everyday",
    blurb: "Classrooms, study and exams.",
  },
  {
    id: "work",
    label: "Work & professional life",
    difficulty: "everyday",
    blurb: "Jobs, meetings and the workplace.",
  },
  {
    id: "food",
    label: "Food & drink",
    difficulty: "everyday",
    blurb: "Eating, drinking and ordering.",
  },
  {
    id: "health",
    label: "Health & emergencies",
    difficulty: "everyday",
    blurb: "Medical vocabulary. Never treated as reliable without a human interpreter.",
  },
  {
    id: "transport",
    label: "Transport & directions",
    difficulty: "extended",
    blurb: "Getting somewhere, and telling someone how.",
  },
  {
    id: "shopping",
    label: "Shopping & money",
    difficulty: "extended",
    blurb: "Prices, paying and the shop.",
  },
  {
    id: "technology",
    label: "Technology & communication",
    difficulty: "extended",
    blurb: "Devices and the ways people reach each other.",
  },
  {
    id: "daily",
    label: "Everyday activities",
    difficulty: "extended",
    blurb: "A day from waking to sleeping.",
  },
  {
    id: "expressions",
    label: "Conversational expressions",
    difficulty: "everyday",
    blurb: "The short phrases that keep a conversation moving.",
  },
  {
    id: "idioms",
    label: "Multi-sign expressions & idioms",
    difficulty: "extended",
    blurb: "Constructions of more than one sign whose meaning is not the sum of the signs.",
  },
];

const GROUPS = {
  fingerspelling: "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(""),
  numbers: [
    "ZERO", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE",
    "TEN", "HUNDRED", "THOUSAND", "FIRST", "SECOND", "THIRD", "MINUTE", "HOUR",
    "DAY", "WEEK", "MONTH", "YEAR", "TODAY", "TOMORROW", "YESTERDAY", "NOW",
    "LATER", "MORNING", "AFTERNOON", "NIGHT", "MANY", "FEW", "ALL", "SOME",
  ],
  greetings: [
    "HELLO", "HI", "GOOD-MORNING", "GOOD-AFTERNOON", "GOOD-NIGHT", "HOW-ARE-YOU",
    "FINE", "THANK-YOU", "PLEASE", "SORRY", "EXCUSE-ME", "GOODBYE",
    "SEE-YOU-LATER", "WELCOME", "NICE-TO-MEET-YOU", "MY-NAME",
  ],
  pronouns: [
    "I", "YOU", "HE", "SHE", "IT", "WE", "THEY", "MY", "YOUR", "HIS", "HER",
    "OUR", "THEIR", "MYSELF", "YOURSELF", "EVERYONE", "SOMEONE", "NOBODY",
  ],
  verbs: [
    "GO", "COME", "WANT", "NEED", "HAVE", "KNOW", "UNDERSTAND", "THINK", "SAY",
    "TELL", "SEE", "LOOK", "GIVE", "TAKE", "MAKE", "WORK", "STUDY", "EAT",
    "DRINK", "SLEEP", "WAIT", "HELP", "LEARN", "READ", "WRITE", "FINISH",
    "START", "TRY", "CAN", "MUST", "LIVE", "FEEL", "REMEMBER", "FORGET",
  ],
  adjectives: [
    "GOOD", "BAD", "BIG", "SMALL", "HAPPY", "SAD", "TIRED", "EASY", "HARD",
    "FAST", "SLOW", "HOT", "COLD", "NEW", "OLD", "BEAUTIFUL", "DIFFICULT",
    "IMPORTANT", "SAME", "DIFFERENT", "RIGHT", "WRONG", "READY", "BUSY",
  ],
  questions: [
    "WHAT", "WHO", "WHERE", "WHEN", "WHY", "HOW", "WHICH", "HOW-MANY",
    "YES", "NO", "MAYBE", "ASK", "ANSWER", "QUESTION", "REALLY", "NOT",
    "DONT-KNOW", "DONT-WANT", "CANT", "NEVER", "NOTHING",
  ],
  family: [
    "MOTHER", "FATHER", "PARENT", "SISTER", "BROTHER", "FAMILY", "CHILD",
    "BABY", "SON", "DAUGHTER", "GRANDMOTHER", "GRANDFATHER", "HUSBAND", "WIFE",
    "FRIEND", "COUSIN", "AUNT", "UNCLE", "PARTNER",
  ],
  emotions: [
    "HAPPY", "SAD", "ANGRY", "SCARED", "EXCITED", "TIRED", "WORRIED", "PROUD",
    "LONELY", "CALM", "CONFUSED", "HURT", "GRATEFUL", "NERVOUS", "STRESSED",
    "RELIEF",
  ],
  school: [
    "SCHOOL", "TEACHER", "STUDENT", "CLASS", "BOOK", "NOTEBOOK", "PEN", "PAPER",
    "HOMEWORK", "TEST", "EXAM", "STUDY", "LEARN", "UNIVERSITY", "LESSON",
    "QUESTION", "ANSWER", "GRADE", "LIBRARY", "SUBJECT", "MATHEMATICS",
  ],
  work: [
    "WORK", "JOB", "BOSS", "COLLEAGUE", "OFFICE", "MEETING", "SALARY",
    "INTERVIEW", "EXPERIENCE", "PROJECT", "DEADLINE", "HIRE", "RESUME",
    "COMPANY", "CLIENT", "SCHEDULE", "TEAM",
  ],
  food: [
    "FOOD", "WATER", "COFFEE", "TEA", "MILK", "BREAD", "RICE", "MEAT",
    "CHICKEN", "FISH", "EGG", "FRUIT", "APPLE", "BANANA", "VEGETABLE", "SUGAR",
    "SALT", "HUNGRY", "THIRSTY", "RESTAURANT", "MENU", "ORDER", "COOK",
  ],
  health: [
    "HEALTH", "DOCTOR", "NURSE", "HOSPITAL", "MEDICINE", "PAIN", "SICK",
    "FEVER", "HEADACHE", "STOMACH", "ALLERGY", "EMERGENCY", "AMBULANCE",
    "INJURY", "BREATHE", "INSURANCE", "PHARMACY", "HELP", "DIZZY", "BLOOD",
  ],
  transport: [
    "CAR", "BUS", "TRAIN", "PLANE", "BICYCLE", "WALK", "STREET", "ROAD",
    "LEFT", "RIGHT", "STRAIGHT", "NEAR", "FAR", "HERE", "THERE", "MAP",
    "AIRPORT", "STATION", "TICKET", "DRIVE", "TURN", "BLOCK",
  ],
  shopping: [
    "MONEY", "PRICE", "COST", "CHEAP", "EXPENSIVE", "BUY", "SELL", "PAY",
    "CASH", "CARD", "STORE", "SHOP", "DISCOUNT", "RECEIPT", "CHANGE", "SIZE",
    "BAG", "OPEN", "CLOSED",
  ],
  technology: [
    "PHONE", "COMPUTER", "INTERNET", "EMAIL", "MESSAGE", "VIDEO", "CAMERA",
    "TEXT", "PASSWORD", "SCREEN", "BATTERY", "CHARGE", "DOWNLOAD", "UPLOAD",
    "WEBSITE", "CALL", "CONNECT", "SIGNAL",
  ],
  daily: [
    "WAKE-UP", "SHOWER", "DRESS", "BREAKFAST", "LUNCH", "DINNER", "CLEAN",
    "WASH", "REST", "WATCH", "LISTEN", "MUSIC", "DOG", "PLAY", "MEET",
    "VISIT", "TRAVEL", "SLEEP",
  ],
  expressions: [
    "OK", "SURE", "I-DONT-KNOW", "UNDERSTAND", "DONT-UNDERSTAND", "AGAIN",
    "SLOW", "REPEAT", "NEVER-MIND", "OF-COURSE", "NO-PROBLEM", "GOOD-LUCK",
    "CONGRATULATIONS", "SAME-AS", "ME-TOO", "WAIT-A-MOMENT",
  ],
  idioms: [
    "TRAIN-GO",
    "WHAT-FOR",
    "HOW-COME",
    "LONG-TIME-NO-SEE",
    "FALL-IN-LOVE",
    "MAKE-UP-MIND",
    "LOOK-FORWARD-TO",
    "GROW-UP",
    "TAKE-CARE",
    "TRUE-BUSINESS",
  ],
};

// The 13 whole signs the bundled model can read, plus the manual alphabet that
// is read letter by letter. Everything else has no recognition data yet.
const READABLE = new Set([
  "HELLO", "YES", "NO", "PLEASE", "THANKS", "SORRY", "HELP", "MORE", "STOP",
  "OK", "ME", "YOU", "NAME",
]);

// Words Nour can perform as whole signs, whether or not they can be read back.
const PERFORMABLE = new Set(EXTRA_SIGNS.map((sign) => sign.label));

const DIFFICULTY = Object.fromEntries(CATEGORIES.map((category) => [category.id, category.difficulty]));

/** The recognition status of one gloss, from the modules that actually exist. */
export function statusFor(gloss, category) {
  if (category === "fingerspelling") return "experimental";
  if (READABLE.has(gloss)) return "experimental";
  return "unsupported";
}

export function sourceFor(gloss, category) {
  if (category === "fingerspelling") return "bundled letter model (hand-authored references)";
  if (READABLE.has(gloss)) return "bundled sign model v0.1";
  return "";
}

export function noteFor(gloss, category) {
  if (category === "fingerspelling") {
    return "Read from one hand, in either dominance. Teach the camera a letter if it is misread.";
  }
  if (READABLE.has(gloss)) {
    return "Read by the bundled model. Not validated on unseen signers.";
  }
  if (PERFORMABLE.has(gloss)) {
    return "Nour can perform this sign. No recognition data yet.";
  }
  return "No training data yet. Regionally variable — check with a Deaf signer before relying on it.";
}

/** Every entry of the knowledge base, ready to store. */
export function allEntries() {
  return Object.entries(GROUPS).flatMap(([category, glosses]) =>
    glosses.map((gloss) => ({
      gloss,
      category,
      difficulty: DIFFICULTY[category] || "core",
      status: statusFor(gloss, category),
      source: sourceFor(gloss, category),
      note: noteFor(gloss, category),
    })),
  );
}

export const TOTAL_ENTRIES = allEntries().length;