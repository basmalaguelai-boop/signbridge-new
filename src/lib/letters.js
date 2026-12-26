// Fingerspelled letters, read from one hand.
//
// A hand is 21 landmarks, normalised the same way for a live hand and for a
// taught one: wrist at the origin, the hand's own size as the unit, y downward.
// Each letter is one or more reference handshapes in that frame, and a letter is
// only accepted when the hand sits inside that letter's radius and no other
// letter is nearly as close — so an unclear hand shows "letter?" instead of
// being guessed into the wrong word.
//
// The references come from the hand-authored ASL shapes in signPoses.js, plus
// the letters taught on this device, which always win because they hold the
// person's own hand rather than an approximation of it.

import { handVector, letterPose, makeHand } from "@/lib/signPoses";
import { readLetters, TAUGHT_TOLERANCE } from "@/lib/letterSamples";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

const distance = (a, b) => {
  let total = 0;
  for (let i = 0; i < a.length; i += 1) total += (a[i] - b[i]) ** 2;
  return Math.sqrt(total);
};

/** The same handshape mirrored, so a letter reads in either hand. */
const flipped = (vector) => vector.map((value, index) => (index % 2 === 0 ? -value : value));

const BUILT = ALPHABET.map((label) => {
  const vector = handVector(makeHand(letterPose(label)));
  return { label, vectors: [vector, flipped(vector)], source: "built" };
});

// A letter only owns the space halfway to its closest lookalike, with a floor so
// a real hand is never excluded by a difference the shapes genuinely have.
BUILT.forEach((proto) => {
  let nearest = Infinity;
  for (const other of BUILT) {
    if (other.label === proto.label) continue;
    for (const mine of proto.vectors) {
      for (const theirs of other.vectors) nearest = Math.min(nearest, distance(mine, theirs));
    }
  }
  proto.tolerance = Math.max(0.3, Math.min(0.6, nearest * 0.5));
});

export const LETTERS = ALPHABET;

function references() {
  const taught = Object.entries(readLetters()).map(([label, entry]) => ({
    label,
    vectors: entry.vectors || [],
    tolerance: TAUGHT_TOLERANCE,
    source: "taught",
  }));
  return [...taught, ...BUILT];
}

/** One hand (21 landmarks) -> the closest letter, or a rejection when unsure. */
export function matchLetter(points) {
  if (!points || points.length < 21) return null;
  const vector = handVector(points);

  const scored = references()
    .map((proto) => ({
      label: proto.label,
      source: proto.source,
      tolerance: proto.tolerance,
      distance: proto.vectors.length ? Math.min(...proto.vectors.map((shape) => distance(vector, shape))) : Infinity,
    }))
    .sort((a, b) => a.distance - b.distance);

  const best = scored[0];
  if (!best || !Number.isFinite(best.distance)) return null;
  const second = scored[1];

  // Two letters that look alike must not be guessed between — but a letter taught
  // on this device holds the person's own hand, so it wins over a built-in shape.
  const ambiguous =
    Boolean(second) &&
    second.source === best.source &&
    second.distance - best.distance < 0.12 &&
    second.distance < best.distance * 1.1;

  return {
    label: best.label,
    source: best.source,
    distance: best.distance,
    radius: best.tolerance,
    confidence: Math.max(0, 1 - best.distance / best.tolerance),
    rejected: best.distance > best.tolerance || ambiguous,
  };
}

/** The normalised hand a letter is taught with, so a save and a read agree. */
export function letterVector(points) {
  return points && points.length >= 21 ? handVector(points) : null;
}