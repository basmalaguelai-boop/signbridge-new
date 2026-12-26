// Nour, the SignBridge mascot.
//
// She is a friendly character, not a realistic human and not a human signer.
// Her hands come from the handshape library in handShapes.js: a sign is measured,
// the closest preset is chosen, and the preset is drawn as one soft cartoon hand.
// The arms pivot from the shoulder through a bent elbow, so a hand in the signing
// space stays attached to the sleeve.
//
// Each frame can carry a motion (in design pixels) so signs move, not just hold.

import {
  HAND_SHAPES,
  blendShape,
  drawCartoonHand,
  drawRestingHand,
  measureHand,
  resolveShape,
} from "@/lib/handShapes";

const SKIN = "#e0ad84";
const SKIN_SHADE = "#bd8a63";
const HOODIE = "#12766f";
const HOODIE_DEEP = "#0b5a55";
const HOODIE_LIGHT = "#1b948b";
const TRIM = "#7fe3d2";
const HAIR = "#3c2718";
const HAIR_LIGHT = "#5c3b26";
const INK = "#14202b";
const EYE = "#fff8ef";
const IRIS = "#5a3520";
const CHEEK = "rgba(190, 92, 74, 0.26)";
const SHOE = "#1b2a36";
const PANTS = "#2b3f57";
const PANTS_DEEP = "#20303f";

const DESIGN_W = 360;
const DESIGN_H = 420;

const TAU = Math.PI * 2;

// The face: one oval, so nothing about her reads as a mask.
const HEAD = { cx: 180, cy: 144, rx: 60, ry: 64 };
const EYE_Y = 148;

// The signing space: both hands up in front of the chest, close to the centre,
// and smaller than they were, so a handshape reads without crowding her face.
const HAND_SCALE = 46;
const SIGN_WRIST = [
  { x: 138, y: 292 },
  { x: 222, y: 292 },
];

// At rest the arms hang straight down her sides and her hands sit against her
// thighs, just outside the edge of the hoodie — clear of the braids and of the
// shoes, and at the same size as a signing hand so the swap happens in place.
const REST_WRIST = [
  { x: 128, y: 286 },
  { x: 232, y: 286 },
];
const REST_HAND_SCALE = 42;

const MOTION_X = 1.5;
const MOTION_Y = 1.5;
const MOTION_SCALE = 1.2;

const SHOULDERS = [
  { x: 143, y: 246, out: -1 },
  { x: 217, y: 246, out: 1 },
];

// The handshape on screen eases towards the one the sign asks for, so a change of
// shape is a hand folding, not a cut.
const eased = new Map();

function shapeFor(side, landmarks, owner, signing) {
  const key = `${owner}:${side}`;
  if (!landmarks) {
    eased.delete(key);
    return null;
  }
  // Between signs the front-facing hand is only a stand-in: at rest it is the
  // side-view resting hand that is drawn.
  const target = signing ? resolveShape(measureHand(landmarks)) : HAND_SHAPES.rest;
  const previous = eased.get(key);
  const shape = previous ? blendShape(previous, target, 0.2) : target;
  eased.set(key, shape);
  return shape;
}

// How far her arms have come up from her sides: 0 at rest, 1 in the signing
// space. Eased by elapsed time, so she rises and settles at the same pace on
// every screen.
const lifted = new Map();

function liftFor(owner, signing, time) {
  const state = lifted.get(owner) || { value: 0, time };
  const delta = Math.min(64, Math.max(0, time - state.time));
  const target = signing ? 1 : 0;
  const rate = signing ? 0.006 : 0.0045;
  const value = state.value + (target - state.value) * (1 - Math.exp(-rate * delta));
  lifted.set(owner, { value, time });
  return value;
}

const mix = (from, to, t) => from + (to - from) * t;

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

// A warm pool of light, so she stands in the same room as the rest of the app.
function drawGlow(context) {
  const glow = context.createRadialGradient(180, 214, 24, 180, 214, 190);
  glow.addColorStop(0, "rgba(79, 168, 224, 0.22)");
  glow.addColorStop(0.58, "rgba(18, 118, 111, 0.14)");
  glow.addColorStop(1, "rgba(18, 118, 111, 0)");
  context.beginPath();
  context.arc(180, 214, 190, 0, TAU);
  context.fillStyle = glow;
  context.fill();
}

function drawBody(context) {
  // soft shadow on the floor
  context.beginPath();
  context.ellipse(180, 384, 74, 11, 0, 0, TAU);
  context.fillStyle = "rgba(8, 20, 32, 0.26)";
  context.fill();

  // trousers: two legs from under the sweater down into the shoes
  [[148, 176], [184, 212]].forEach(([left, right]) => {
    roundRect(context, left, 322, right - left, 44, 11);
    context.fillStyle = PANTS;
    context.fill();
  });

  // a soft crease down the outside of each leg, and a cuff above the shoe
  [[162, 1], [198, -1]].forEach(([cx, dir]) => {
    context.beginPath();
    context.moveTo(cx + dir * 5, 344);
    context.lineTo(cx + dir * 3, 366);
    context.strokeStyle = PANTS_DEEP;
    context.lineWidth = 2.6;
    context.lineCap = "round";
    context.stroke();
  });
  [[148, 176], [184, 212]].forEach(([left, right]) => {
    roundRect(context, left, 356, right - left, 12, 6);
    context.fillStyle = PANTS_DEEP;
    context.fill();
  });

  // shoes
  context.fillStyle = SHOE;
  roundRect(context, 148, 364, 28, 18, 9);
  context.fill();
  roundRect(context, 184, 364, 28, 18, 9);
  context.fill();

  // the hood, bunched behind her neck
  context.beginPath();
  context.ellipse(180, 222, 42, 25, 0, 0, TAU);
  context.fillStyle = HOODIE_DEEP;
  context.fill();

  // the sweater: shoulders, a waist and a hem — a garment, not a pill. Narrower
  // than the head, so it reads as clothing on a person rather than a sack.
  context.beginPath();
  context.moveTo(160, 216);
  context.bezierCurveTo(150, 230, 137, 238, 134, 258);
  context.lineTo(132, 328);
  context.quadraticCurveTo(180, 342, 228, 328);
  context.lineTo(226, 258);
  context.bezierCurveTo(223, 238, 210, 230, 200, 216);
  context.quadraticCurveTo(180, 236, 160, 216);
  context.closePath();
  context.fillStyle = HOODIE;
  context.fill();

  // light down the left shoulder
  context.save();
  context.clip();
  const sheen = context.createLinearGradient(134, 222, 190, 336);
  sheen.addColorStop(0, "rgba(255, 255, 255, 0.18)");
  sheen.addColorStop(0.6, "rgba(255, 255, 255, 0)");
  context.fillStyle = sheen;
  context.fillRect(126, 214, 110, 150);
  context.restore();

  // ribbed hem
  context.beginPath();
  context.moveTo(134, 326);
  context.quadraticCurveTo(180, 340, 226, 326);
  context.strokeStyle = HOODIE_DEEP;
  context.lineWidth = 10;
  context.lineCap = "round";
  context.stroke();

  // collar band around the neckline
  context.beginPath();
  context.moveTo(160, 217);
  context.quadraticCurveTo(180, 239, 200, 217);
  context.strokeStyle = HOODIE_LIGHT;
  context.lineWidth = 7;
  context.stroke();

  // drawstrings
  [
    [169, 236],
    [191, 236],
  ].forEach(([x, y]) => {
    const drift = x < 180 ? -4 : 4;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + drift, y + 26);
    context.strokeStyle = TRIM;
    context.lineWidth = 3.5;
    context.stroke();
    context.beginPath();
    context.arc(x + drift, y + 29, 3, 0, TAU);
    context.fillStyle = TRIM;
    context.fill();
  });

  // pocket
  context.beginPath();
  context.moveTo(156, 312);
  context.quadraticCurveTo(180, 326, 204, 312);
  context.strokeStyle = "rgba(127, 227, 210, 0.85)";
  context.lineWidth = 4;
  context.lineCap = "round";
  context.stroke();

  // little star pin
  context.save();
  context.translate(210, 244);
  context.fillStyle = TRIM;
  context.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? 7.5 : 3.4;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) context.moveTo(px, py);
    else context.lineTo(px, py);
  }
  context.closePath();
  context.fill();
  context.restore();
}

// Both sleeves, each a shoulder-to-elbow-to-wrist bend that follows the hand.
// Raised, the elbow swings out and the forearm comes up; lowered, the sleeve
// hangs closer to her side.
function drawArms(context, wrists, lift) {
  context.lineCap = "round";
  context.lineJoin = "round";

  SHOULDERS.forEach((shoulder, index) => {
    const wrist = wrists[index];
    const elbow = {
      x: (shoulder.x + wrist.x) / 2 + shoulder.out * mix(5, 30, lift),
      y: (shoulder.y + wrist.y) / 2 + mix(4, 26, lift),
    };

    context.beginPath();
    context.moveTo(shoulder.x, shoulder.y);
    context.quadraticCurveTo(elbow.x, elbow.y, wrist.x, wrist.y);
    context.strokeStyle = HOODIE_DEEP;
    context.lineWidth = 19;
    context.stroke();
  });
}

function drawEye(context, x, blink, dir) {
  if (blink) {
    context.beginPath();
    context.strokeStyle = INK;
    context.lineWidth = 3.6;
    context.lineCap = "round";
    context.moveTo(x - 8.5, EYE_Y);
    context.quadraticCurveTo(x, EYE_Y + 3.5, x + 8.5, EYE_Y);
    context.stroke();
    return;
  }

  // white of the eye, then a warm iris — never a solid black stare
  context.beginPath();
  context.ellipse(x, EYE_Y, 9, 9, 0, 0, TAU);
  context.fillStyle = EYE;
  context.fill();
  context.strokeStyle = "rgba(8, 20, 32, 0.16)";
  context.lineWidth = 1.5;
  context.stroke();

  context.beginPath();
  context.arc(x, EYE_Y + 0.6, 5.2, 0, TAU);
  context.fillStyle = IRIS;
  context.fill();

  context.beginPath();
  context.arc(x, EYE_Y + 1, 2.4, 0, TAU);
  context.fillStyle = INK;
  context.fill();

  context.beginPath();
  context.arc(x - 2.2, EYE_Y - 2.4, 1.9, 0, TAU);
  context.fillStyle = "#ffffff";
  context.fill();

  // a soft lid, so the eye is held rather than floating
  context.beginPath();
  context.strokeStyle = "rgba(8, 20, 32, 0.45)";
  context.lineWidth = 2.2;
  context.lineCap = "round";
  context.moveTo(x - 9, EYE_Y - 5.5);
  context.quadraticCurveTo(x, EYE_Y - 10.5, x + 9, EYE_Y - 5.5);
  context.stroke();

  // lashes: three flicks off the outer corner
  context.strokeStyle = INK;
  context.lineWidth = 2.6;
  [
    [8, -6, 13.5, -10.5],
    [5, -8.6, 10, -14],
    [1.5, -10.2, 3.5, -15.5],
  ].forEach(([bx, by, tx, ty]) => {
    context.beginPath();
    context.moveTo(x + dir * bx, EYE_Y + by);
    context.lineTo(x + dir * tx, EYE_Y + ty);
    context.stroke();
  });
}

function drawHead(context, { blink, mouthOpen, brow, smile }) {
  // neck
  context.fillStyle = SKIN;
  roundRect(context, 164, 180, 32, 42, 15);
  context.fill();

  // Hair behind the head, cut off at the cheek line: the skull is covered, but
  // no dark mass ever hangs below the jaw, which is what read as a beard.
  context.save();
  context.beginPath();
  context.ellipse(HEAD.cx, HEAD.cy - 2, 70, 74, 0, 0, TAU);
  context.clip();
  context.fillStyle = HAIR;
  context.fillRect(0, 0, DESIGN_W, 162);
  context.restore();

  // A plait down each side, one over each shoulder, falling just outside the
  // jaw so no dark shape ever sits under the chin.
  const drawBraid = (flip) => {
    // The plait ends at the shoulder, so a resting hand never lands on it.
    const segments = [
      [244, 154, 0.4],
      [250, 176, -0.4],
      [245, 198, 0.4],
      [251, 220, -0.4],
      [246, 242, 0.4],
    ];
    context.fillStyle = HAIR;
    segments.forEach(([bx, by, angle], index) => {
      context.save();
      context.translate(flip ? DESIGN_W - bx : bx, by);
      context.rotate(flip ? -angle : angle);
      context.beginPath();
      context.ellipse(0, 0, 14, 11, 0, 0, TAU);
      context.fill();
      if (index % 2 === 0) {
        context.beginPath();
        context.ellipse(flip ? 2 : -2, -2, 9, 5, 0, Math.PI * 0.1, Math.PI * 1.1);
        context.strokeStyle = HAIR_LIGHT;
        context.lineWidth = 2.4;
        context.stroke();
      }
      context.restore();
    });

    // the tie at the end of the plait
    const tx = flip ? DESIGN_W - 248 : 248;
    const out = flip ? -8 : 8;
    roundRect(context, tx - 8, 248, 16, 9, 4.5);
    context.fillStyle = TRIM;
    context.fill();
    context.beginPath();
    context.moveTo(tx, 257);
    context.quadraticCurveTo(tx + out, 270, tx, 278);
    context.quadraticCurveTo(tx - out, 270, tx, 257);
    context.fillStyle = HAIR;
    context.fill();
  };
  drawBraid(false);
  drawBraid(true);

  // face
  context.save();
  context.shadowColor = "rgba(8, 20, 32, 0.24)";
  context.shadowBlur = 16;
  context.shadowOffsetY = 7;
  context.beginPath();
  context.ellipse(HEAD.cx, HEAD.cy, HEAD.rx, HEAD.ry, 0, 0, TAU);
  context.fillStyle = SKIN;
  context.fill();
  context.restore();

  context.beginPath();
  context.ellipse(HEAD.cx, HEAD.cy, HEAD.rx, HEAD.ry, 0, 0, TAU);
  context.strokeStyle = SKIN_SHADE;
  context.lineWidth = 2.4;
  context.stroke();

  // fringe: parted near the middle, sweeping softly away from the face
  const drawSweep = () => {
    context.beginPath();
    context.moveTo(181, 74);
    context.bezierCurveTo(150, 76, 121, 94, 119, 138);
    context.quadraticCurveTo(127, 110, 149, 101);
    context.quadraticCurveTo(169, 94, 181, 82);
    context.closePath();
    context.fill();
  };
  context.fillStyle = HAIR;
  drawSweep();
  context.save();
  context.translate(360, 0);
  context.scale(-1, 1);
  drawSweep();
  context.restore();

  // the part line
  context.beginPath();
  context.moveTo(181, 76);
  context.lineTo(181, 88);
  context.strokeStyle = "rgba(255, 255, 255, 0.16)";
  context.lineWidth = 2;
  context.stroke();

  // cheeks
  context.fillStyle = CHEEK;
  [
    [143, 170],
    [217, 170],
  ].forEach(([cx, cy]) => {
    context.beginPath();
    context.ellipse(cx, cy, 13, 7, 0, 0, TAU);
    context.fill();
  });

  drawEye(context, 157, blink, -1);
  drawEye(context, 203, blink, 1);

  // eyebrows: soft arcs that lift and settle while she signs, because a raised
  // brow is part of the grammar of a sign, not decoration.
  context.strokeStyle = "rgba(8, 20, 32, 0.7)";
  context.lineWidth = 3;
  context.lineCap = "round";
  [157, 203].forEach((x) => {
    context.beginPath();
    context.moveTo(x - 10, EYE_Y - 21 - brow);
    context.quadraticCurveTo(x, EYE_Y - 25 - brow * 1.3, x + 10, EYE_Y - 20 - brow);
    context.stroke();
  });

  // nose: a small soft hook, not a shape
  context.beginPath();
  context.moveTo(177, 162);
  context.quadraticCurveTo(181, 168, 184, 166);
  context.strokeStyle = "rgba(176, 120, 88, 0.85)";
  context.lineWidth = 3;
  context.stroke();

  // mouth
  if (mouthOpen) {
    context.beginPath();
    context.ellipse(180, 187, 10, 7.5 + smile, 0, 0, TAU);
    context.fillStyle = "#a1503c";
    context.fill();
    context.beginPath();
    context.ellipse(180, 190 + smile * 0.4, 5.5, 2.6 + smile * 0.4, 0, 0, TAU);
    context.fillStyle = "#d97c6c";
    context.fill();
  } else {
    context.beginPath();
    context.strokeStyle = "#a1503c";
    context.lineWidth = 3.6;
    context.lineCap = "round";
    context.moveTo(169, 183);
    context.quadraticCurveTo(180, 193 + smile * 1.6, 191, 183);
    context.stroke();
  }
}

// A few four-point stars drifting around her while a word is being signed.
function drawSparkles(context, time) {
  const stars = [
    [54, 130, 0],
    [316, 168, 1.6],
    [70, 296, 3.1],
    [300, 320, 4.4],
  ];
  context.fillStyle = "rgba(127, 227, 210, 0.9)";
  for (const [x, y, phase] of stars) {
    const pulse = 0.6 + 0.4 * Math.sin(time / 420 + phase);
    const radius = 5 * pulse + 1.5;
    context.save();
    context.translate(x, y + Math.sin(time / 900 + phase) * 4);
    context.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const r = i % 2 === 0 ? radius : radius * 0.38;
      const angle = (Math.PI / 4) * i - Math.PI / 2;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.restore();
  }
}

function drawChip(context, text) {
  if (!text) return;
  context.font = '600 19px "Sora", "Inter", system-ui, sans-serif';
  const width = context.measureText(text).width + 36;

  context.beginPath();
  roundRect(context, 180 - width / 2, 12, width, 34, 17);
  context.fillStyle = "rgba(8, 20, 32, 0.94)";
  context.fill();
  context.strokeStyle = "rgba(242, 180, 94, 0.7)";
  context.lineWidth = 1.5;
  context.stroke();

  context.fillStyle = "#fff6ea";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, 180, 30);
  context.textAlign = "start";
}

export default function drawNour(context, width, height, state) {
  const {
    right = null,
    left = null,
    word = "",
    letter = null,
    speaking = false,
    signing: active = null,
    time = 0,
    motion = {},
    id = "nour",
  } = state;

  const scale = Math.min(width / DESIGN_W, height / DESIGN_H);
  const bob = Math.sin(time / 700) * 2.2;
  const signing = active ?? Boolean(word);

  // Her eyes stay open while she signs, blinking only now and then.
  const blink = Math.sin(time / (signing ? 2400 : 1550)) > (signing ? 0.996 : 0.985);
  const mouthOpen = speaking && Math.sin(time / 190) > 0.1;

  // Signing lifts the brows and moves the mouth; at rest the face settles into a
  // soft, easy smile.
  const brow = signing ? 1.7 + Math.sin(time / 520) * 1.5 : 0.6 + Math.sin(time / 1500) * 0.5;
  const smile = signing ? Math.sin(time / 430) * 1.1 : 0.9 + Math.sin(time / 2600) * 0.4;

  // Path values are authored small; amplified so a gesture reads at panel size.
  const dx = (motion.rx || 0) * MOTION_X;
  const dy = (motion.ry || 0) * MOTION_Y;
  const handScale = HAND_SCALE * (1 + ((motion.scale || 1) - 1) * MOTION_SCALE);

  const lift = liftFor(id, signing, time);

  context.clearRect(0, 0, width, height);
  context.save();
  context.translate((width - DESIGN_W * scale) / 2, (height - DESIGN_H * scale) / 2 + bob * scale);
  context.scale(scale, scale);

  // Positive rx brings both hands towards the centre; negative takes them apart.
  const wrists = [0, 1].map((side) => ({
    x: mix(REST_WRIST[side].x, SIGN_WRIST[side].x, lift) + (side === 0 ? dx : -dx),
    y: mix(REST_WRIST[side].y, SIGN_WRIST[side].y, lift) + dy,
  }));
  // The resting hands are a side view; the front-facing signing hands take over
  // as her arms come up, so the swap is a fade at the same wrist, not a jump.
  const restAlpha = 1 - Math.min(1, Math.max(0, (lift - 0.25) / 0.25));
  const signAlpha = 1 - restAlpha;

  const rightShape = shapeFor("right", right, id, signing);
  const leftShape = shapeFor("left", left, id, signing);

  drawGlow(context);
  drawBody(context);
  drawArms(context, wrists, lift);
  drawHead(context, { blink, mouthOpen, brow, smile });
  if (signing) drawSparkles(context, time);

  // Her resting hands: palms turned in against her thighs, so we see their sides.
  if (restAlpha > 0.01) {
    context.globalAlpha = restAlpha;
    [0, 1].forEach((side) => {
      drawRestingHand(context, {
        ...wrists[side],
        scale: REST_HAND_SCALE,
        flip: side === 1,
      });
    });
    context.globalAlpha = 1;
  }

  // Her signing hands: the front and back of the hand, up in the signing space.
  if (signAlpha > 0.01) {
    context.globalAlpha = signAlpha;
    if (rightShape) {
      drawCartoonHand(context, rightShape, { ...wrists[0], scale: handScale, flip: true });
    }
    if (leftShape) {
      drawCartoonHand(context, leftShape, { ...wrists[1], scale: handScale, flip: false });
    }
    context.globalAlpha = 1;
  }

  drawChip(context, letter ? `${word} · ${letter}` : word);

  context.restore();
}