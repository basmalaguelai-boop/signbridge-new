// Words learned on this device, from the recordings people make on the
// vocabulary page. There is no server-side training: the browser averages the
// recorded hand vectors into one prototype per word and keeps it in
// localStorage, which is what makes a newly recorded sign usable straight away.

const KEY = "signbridge.learned.v1";
export const MIN_TAKES = 3;

export function readLearned() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.words?.length ? parsed : null;
  } catch {
    return null;
  }
}

export function clearLearned() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}

function parseFrames(landmarks) {
  return String(landmarks || "")
    .split(/\s*\n\s*/)
    .map((row) => row.split(",").map(Number))
    .filter((row) => row.length === 84 && row.every((value) => Number.isFinite(value)));
}

function standardise(frame, model) {
  return frame.map((value, index) => (value - model.mean[index]) / (model.std[index] || 1));
}

/**
 * Recordings -> one prototype per word.
 * Each take is reduced to its average frame, each word to the average take, and
 * the spread of the takes decides how far from the prototype we still accept it.
 */
export function trainFromTakes(takes, model) {
  if (!model?.mean?.length) return { words: [], skipped: [], totalTakes: 0 };

  const perLabel = new Map();

  for (const take of takes || []) {
    const label = (take.label || "").trim().toUpperCase();
    const frames = parseFrames(take.landmarks);
    if (!label || frames.length === 0) continue;

    const vector = new Array(84).fill(0);
    for (const frame of frames) {
      const standardised = standardise(frame, model);
      for (let i = 0; i < 84; i += 1) vector[i] += standardised[i];
    }
    for (let i = 0; i < 84; i += 1) vector[i] /= frames.length;

    const bucket = perLabel.get(label) || [];
    bucket.push(vector);
    perLabel.set(label, bucket);
  }

  const words = [];
  const skipped = [];

  for (const [label, vectors] of perLabel) {
    if (vectors.length < MIN_TAKES) {
      skipped.push({ label, count: vectors.length });
      continue;
    }

    const prototype = new Array(84).fill(0);
    for (const vector of vectors) {
      for (let i = 0; i < 84; i += 1) prototype[i] += vector[i];
    }
    for (let i = 0; i < 84; i += 1) prototype[i] /= vectors.length;

    let spread = 0;
    for (const vector of vectors) {
      let total = 0;
      for (let i = 0; i < 84; i += 1) total += (vector[i] - prototype[i]) ** 2;
      spread += Math.sqrt(total);
    }
    spread /= vectors.length;

    words.push({
      label,
      prototype,
      // The bundled signs sit 1.7 to 12.4 apart in this space, so a learned word
      // gets a ring wide enough for a different body and camera, and no wider.
      radius: Math.max(2.5, Math.min(6, spread * 1.8)),
      takes: vectors.length,
    });
  }

  const learned = { trainedAt: new Date().toISOString(), words };
  if (words.length && typeof window !== "undefined") {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(learned));
    } catch {
      /* storage blocked: the words still work for this tab */
    }
  }

  return { ...learned, skipped, totalTakes: (takes || []).length };
}