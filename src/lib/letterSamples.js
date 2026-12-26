// Letters taught on this device. A built-in handshape can never match everyone's
// hand exactly, so a letter the person shows once is remembered here and used by
// the reader from then on. Stored on this device only.

const KEY = "signbridge.letters.v1";

export const TAUGHT_TOLERANCE = 0.4;

function store() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readLetters() {
  const local = store();
  if (!local) return {};
  try {
    return JSON.parse(local.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}

/** Keep a taught hand as the running average of every take for that letter. */
export function teachLetter(label, vector) {
  const all = readLetters();
  const previous = all[label];
  if (previous?.vectors?.length) {
    const takes = previous.takes || 1;
    const mean = previous.vectors[0].map((value, index) => (value * takes + vector[index]) / (takes + 1));
    all[label] = { vectors: [mean], takes: Math.min(takes + 1, 15) };
  } else {
    all[label] = { vectors: [vector], takes: 1 };
  }
  const local = store();
  try {
    local?.setItem(KEY, JSON.stringify(all));
  } catch {
    /* the letter still reads for this visit */
  }
  return all;
}

export function forgetLetters() {
  const local = store();
  try {
    local?.removeItem(KEY);
  } catch {
    /* nothing to forget */
  }
}