// SignBridge pose maths.
//
// A "pose" is 21 hand landmarks in a wrist-centred, palm-scaled 2D frame:
// (0,0) is the wrist, one unit is roughly one palm length, and y grows downward
// like an image. Landmark order follows MediaPipe HandLandmarker:
// 0 wrist · 1-4 thumb · 5-8 index · 9-12 middle · 13-16 ring · 17-20 pinky.
//
// The poses below are hand-authored approximations. They let the whole pipeline
// (landmarks -> 84 numbers -> softmax -> mascot) run end to end before the
// notebook exports a trained model.json.

import { EXTRA_SIGNS, MOTIONS } from "@/lib/lexicon";

const D = Math.PI / 180;

const FINGERS = [
  // base point on the palm, resting angle (degrees from "up"), segment lengths, curl per joint
  { base: [-0.30, -0.18], angle: -52, lengths: [0.20, 0.16, 0.13], curlStep: 68 },
  { base: [-0.24, -0.50], angle: -10, lengths: [0.30, 0.21, 0.16], curlStep: 100 },
  { base: [-0.07, -0.54], angle: -2, lengths: [0.32, 0.22, 0.17], curlStep: 100 },
  { base: [0.09, -0.51], angle: 6, lengths: [0.29, 0.20, 0.15], curlStep: 100 },
  { base: [0.24, -0.44], angle: 15, lengths: [0.24, 0.17, 0.13], curlStep: 100 },
];

const REST = { curl: [0.36, 0.36, 0.36, 0.36, 0.36], spread: 5 };

// The hand that is not signing still shows: it rests, mirrored on the other side.
const restLeft = () => makeHand({ ...REST, mirrorX: true });

/** Build 21 hand landmarks from a compact pose description. */
export function makeHand({ curl = [0, 0, 0, 0, 0], spread = 0, tilt = 0, mirrorX = false } = {}) {
  const points = [[0, 0]];

  for (let f = 0; f < 5; f += 1) {
    const curlAmount = Math.min(1, Math.max(0, curl[f] == null ? 0 : curl[f]));
    const [baseX, baseY] = FINGERS[f].base;
    let x = baseX;
    let y = baseY;
    let angle = (FINGERS[f].angle + (f === 0 ? 0 : (f - 2) * spread)) * D;

    points.push([x, y]);

    for (let joint = 0; joint < 3; joint += 1) {
      angle += curlAmount * FINGERS[f].curlStep * D;
      const length = FINGERS[f].lengths[joint] * (1 - 0.24 * curlAmount);
      x += Math.sin(angle) * length;
      y -= Math.cos(angle) * length;
      points.push([x, y]);
    }
  }

  const t = tilt * D;
  const cos = Math.cos(t);
  const sin = Math.sin(t);

  return points.map(([x, y]) => {
    const rx = x * cos - y * sin;
    const ry = x * sin + y * cos;
    return [mirrorX ? -rx : rx, ry];
  });
}

const asPair = (point) => (Array.isArray(point) ? point : [point.x, point.y]);

/** One hand -> 42 numbers: each point centred on the wrist and divided by the hand's own size. */
export function handVector(points) {
  const out = new Array(42).fill(0);
  if (!points || points.length < 21) return out;

  const pairs = points.map(asPair);
  const [wristX, wristY] = pairs[0];
  let size = 0;
  for (const [x, y] of pairs) size = Math.max(size, Math.hypot(x - wristX, y - wristY));
  if (!size) size = 1;

  for (let i = 0; i < 21; i += 1) {
    out[i * 2] = (pairs[i][0] - wristX) / size;
    out[i * 2 + 1] = (pairs[i][1] - wristY) / size;
  }
  return out;
}

/** Right hand then left hand: the 84 numbers the classifier was trained on. */
export function buildVector(right, left) {
  return [...handVector(right), ...handVector(left)];
}

const CORE_SIGNS = [
  { label: "HELLO", right: { curl: [0, 0, 0, 0, 0], spread: 14, tilt: -6 } },
  { label: "YES", right: { curl: [0.85, 1, 1, 1, 1] } },
  { label: "NO", right: { curl: [0.9, 0.55, 0.55, 1, 1] } },
  { label: "PLEASE", right: { curl: [0.1, 0.05, 0.05, 0.05, 0.05], tilt: 22 } },
  { label: "THANKS", right: { curl: [0.15, 0.02, 0.02, 0.02, 0.02], tilt: -26 } },
  { label: "SORRY", right: { curl: [0.05, 1, 1, 1, 1], tilt: 12 } },
  { label: "HELP", right: { curl: [1, 0.35, 1, 1, 1] }, left: { curl: [0.15, 0.05, 0.05, 0.05, 0.05], tilt: -18 } },
  { label: "MORE", right: { curl: [0.4, 0.3, 0.3, 0.3, 0.3] }, left: { curl: [0.4, 0.3, 0.3, 0.3, 0.3], tilt: 10 } },
  { label: "STOP", right: { curl: [0.05, 0, 0, 0, 0], spread: 10 } },
  { label: "OK", right: { curl: [0.75, 0.9, 0, 0, 0], spread: 6 } },
  { label: "ME", right: { curl: [0.6, 0.02, 1, 1, 1] } },
  { label: "YOU", right: { curl: [0.6, 0.02, 1, 1, 1], tilt: -42 } },
  { label: "NAME", right: { curl: [0.9, 0.05, 0.05, 1, 1] }, left: { curl: [0.9, 0.05, 0.05, 1, 1], tilt: 14 } },
];

// The thirteen the camera can read, then the rest of the everyday lexicon Nour
// signs for the hearing side of the call. A word the camera already reads keeps
// its starter pose and movement.
const CORE_LABELS = new Set(CORE_SIGNS.map((sign) => sign.label));
export const EXTRA_WORDS = EXTRA_SIGNS.filter((sign) => !CORE_LABELS.has(sign.label));
export const SIGNS = [...CORE_SIGNS, ...EXTRA_WORDS];
export const READABLE_SIGNS = CORE_SIGNS.map((sign) => sign.label);
export const SIGN_COUNT = SIGNS.length;

// Rough handshapes for fingerspelling. Movement between letters is what carries
// meaning in a real manual alphabet; here each letter is a still hand.
const LETTERS = {
  A: { curl: [0.3, 1, 1, 1, 1] },
  B: { curl: [0.85, 0, 0, 0, 0], spread: -4 },
  C: { curl: [0.45, 0.42, 0.42, 0.42, 0.42], spread: 6 },
  D: { curl: [0.5, 0, 0.85, 0.85, 0.85] },
  E: { curl: [0.6, 0.85, 0.85, 0.85, 0.85] },
  F: { curl: [0.55, 0.55, 0, 0, 0], spread: 6 },
  G: { curl: [0.1, 0.15, 1, 1, 1], tilt: -60 },
  H: { curl: [0.85, 0.05, 0.05, 1, 1], tilt: -88 },
  I: { curl: [0.9, 1, 1, 1, 0] },
  J: { curl: [0.9, 1, 1, 1, 0], tilt: -24 },
  K: { curl: [0.2, 0.1, 0.2, 1, 1], spread: 10 },
  L: { curl: [0.05, 0.02, 1, 1, 1] },
  M: { curl: [0.55, 0.95, 0.85, 0.85, 0.9] },
  N: { curl: [0.55, 0.95, 0.95, 0.85, 0.9] },
  O: { curl: [0.6, 0.6, 0.6, 0.6, 0.6] },
  P: { curl: [0.5, 0.05, 0.05, 1, 1], tilt: -72 },
  Q: { curl: [0.15, 0.2, 1, 1, 1], tilt: -84 },
  R: { curl: [0.85, 0.05, 0.05, 1, 1], spread: -10 },
  S: { curl: [0.35, 1, 1, 1, 1] },
  T: { curl: [0.6, 0.95, 1, 1, 1] },
  U: { curl: [0.9, 0.05, 0.05, 1, 1], spread: -2 },
  V: { curl: [0.9, 0.05, 0.05, 1, 1], spread: 14 },
  W: { curl: [0.9, 0.05, 0.05, 0.05, 1], spread: 12 },
  X: { curl: [0.85, 0.45, 1, 1, 1] },
  Y: { curl: [0.02, 1, 1, 1, 0] },
  Z: { curl: [0.85, 0.05, 1, 1, 1] },
};

export function letterPose(letter) {
  return LETTERS[letter] || REST;
}

export function isKnownSign(word) {
  const clean = (word || "").trim().toUpperCase();
  return SIGNS.some((sign) => sign.label === clean);
}

/**
 * The frames the mascot plays for a word.
 * Known signs replay their hand shape with a small movement; anything else is
 * fingerspelled one letter at a time and reported as such.
 */
// How each sign moves, in mascot pixels: [rx, ry, tilt, scale]. Positive rx
// brings both hands towards the centre, negative takes them apart. Movement is
// half of a sign, so these paths belong to the vocabulary, not to decoration.
const CORE_PATHS = {
  HELLO: [[-2, 0, -4, 1], [-16, -4, 14, 1], [-2, -2, -6, 1], [-16, -4, 14, 1], [-2, 0, -4, 1]],
  YES: [[0, -6, 0, 1], [0, 12, 0, 1], [0, -4, 0, 1], [0, 12, 0, 1], [0, -4, 0, 1]],
  NO: [[0, 0, 0, 1], [6, -6, -4, 1], [-2, 2, 4, 1], [6, -6, -4, 1], [0, 0, 0, 1]],
  PLEASE: [[0, 0, 0, 1], [6, -8, 0, 1], [0, -12, 0, 1], [-6, -8, 0, 1], [0, 0, 0, 1]],
  THANKS: [[12, -26, 0, 1], [6, -12, 0, 1], [0, 0, 0, 1], [-8, 10, 0, 1], [-12, 16, 0, 1]],
  SORRY: [[4, -6, 0, 1], [0, -10, 0, 1], [-4, -6, 0, 1], [0, -2, 0, 1], [0, 0, 0, 1]],
  HELP: [[0, -8, 0, 1], [0, 4, 0, 1], [0, -2, 0, 1], [0, 4, 0, 1], [0, 0, 0, 1]],
  MORE: [[-8, 0, 0, 1], [0, 0, 0, 1], [6, 2, 0, 1], [10, 2, 0, 1], [12, 0, 0, 1]],
  STOP: [[0, 0, 0, 1], [0, -2, 0, 1.06], [0, -4, 0, 1.12], [0, -2, 0, 1.06], [0, 0, 0, 1]],
  OK: [[0, 0, 0, 1], [0, -6, 0, 1.03], [0, 0, 0, 1], [0, -4, 0, 1.02], [0, 0, 0, 1]],
  ME: [[-6, 0, 0, 1], [-2, -6, 0, 1], [2, -10, 0, 1], [4, -12, 0, 1], [4, -12, 0, 1]],
  YOU: [[0, 0, 0, 1], [0, -2, 0, 1.05], [0, -3, 0, 1.1], [0, -3, 0, 1.1], [0, -2, 0, 1.06]],
  NAME: [[-6, 0, 0, 1], [2, 0, 0, 1], [6, -2, 0, 1], [2, 0, 0, 1], [-6, 0, 0, 1]],
};

const STILL = [[0, 0, 0, 1], [0, -2, 0, 1], [0, 0, 0, 1]];

// Every word's movement, keyed by label: the 13 starter signs keep their own
// authored paths, the rest of the lexicon picks its motion by name.
const PATHS = {
  ...CORE_PATHS,
  ...Object.fromEntries(EXTRA_WORDS.map((sign) => [sign.label, MOTIONS[sign.path] || STILL])),
};

// Wrist rotation is a big part of how a handshape reads; the authored angles are
// small, so every frame's tilt is amplified the same way the travel is.
const TILT_GAIN = 1.8;

const DIGITS = { 0: "ZERO", 1: "ONE", 2: "TWO", 3: "THREE", 4: "FOUR", 5: "FIVE", 6: "SIX", 7: "SEVEN", 8: "EIGHT", 9: "NINE" };

export function framesForWord(word) {
  const clean = (word || "").trim().toUpperCase();

  if (!clean) {
    return { frames: [{ right: makeHand(REST), left: restLeft(), letter: null }], fingerspelled: false, known: false };
  }

  const sign = SIGNS.find((item) => item.label === clean);
  if (sign) {
    const path = PATHS[clean] || STILL;
    const frames = path.map(([rx = 0, ry = 0, tilt = 0, scale = 1]) => ({
      right: makeHand({ ...sign.right, tilt: (sign.right.tilt || 0) + tilt * TILT_GAIN }),
      left: sign.left
        ? makeHand({ ...sign.left, mirrorX: true, tilt: (sign.left.tilt || 0) - tilt * TILT_GAIN })
        : restLeft(),
      letter: null,
      motion: { rx, ry, scale },
    }));
    return { frames, fingerspelled: false, known: true };
  }

  const letters = clean.replace(/[^A-Z0-9]/g, "").split("");
  const frames = [];
  for (const letter of letters) {
    // A number in the text is signed as that number, spelled only if we have no sign for it.
    const numberSign = DIGITS[letter] ? SIGNS.find((item) => item.label === DIGITS[letter]) : null;
    if (numberSign) {
      const path = PATHS[numberSign.label] || STILL;
      for (const [rx = 0, ry = 0, tilt = 0, scale = 1] of path.slice(0, 3)) {
        frames.push({
          right: makeHand({ ...numberSign.right, tilt: (numberSign.right.tilt || 0) + tilt * TILT_GAIN }),
          left: restLeft(),
          letter,
          motion: { rx, ry, scale },
        });
      }
      continue;
    }

    const pose = letterPose(letter);
    for (let repeat = 0; repeat < 2; repeat += 1) {
      frames.push({
        // Each letter arrives slightly smaller and to the side, so the change of
        // shape between two letters is visible even when the shapes look alike.
        right: makeHand({ ...pose, tilt: (pose.tilt || 0) + (repeat === 0 ? -7 : 7) }),
        left: restLeft(),
        letter,
        motion: repeat === 0 ? { rx: -6, ry: -9, scale: 0.94 } : { rx: 6, ry: 2, scale: 1.04 },
      });
    }
  }
  if (frames.length === 0) frames.push({ right: makeHand(REST), left: restLeft(), letter: null });

  return { frames, fingerspelled: true, known: false };
}

const mix = (a, b, t) => a + (b - a) * t;

function mixHand(from, to, t) {
  if (!from || !to) return t < 0.5 ? from || to : to || from;
  return from.map(([x, y], index) => [mix(x, to[index][0], t), mix(y, to[index][1], t)]);
}

/**
 * Halfway between two frames. Frames are poses, not stills: blending them turns
 * a path of five poses into one continuous movement, which is what a sign is.
 */
export function blendFrames(from, to, t) {
  if (!from) return to || { right: null, left: null, letter: null, motion: {} };
  if (!to || t <= 0) return from;

  const fromMotion = from.motion || {};
  const toMotion = to.motion || {};

  return {
    right: mixHand(from.right, to.right, t),
    left: Boolean(from.left) === Boolean(to.left) ? mixHand(from.left, to.left, t) : t < 0.5 ? from.left : to.left,
    letter: t < 0.5 ? from.letter : to.letter,
    motion: {
      rx: mix(fromMotion.rx || 0, toMotion.rx || 0, t),
      ry: mix(fromMotion.ry || 0, toMotion.ry || 0, t),
      scale: mix(fromMotion.scale || 1, toMotion.scale || 1, t),
    },
  };
}