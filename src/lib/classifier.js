// Hand-sign classifier, run by hand in JavaScript — no Python, no backend.
//
//   p = softmax((x - mean) / std @ W + b)
//
// Softmax alone is dangerously confident on signs it has never seen, so we also
// measure the distance from the input to the nearest sign the model actually
// learned. Above `reject_distance` we show "sign?" instead of guessing.

import { readLearned } from "@/lib/learnedModel";

let cachedModel = null;

export async function loadModel() {
  if (!cachedModel) {
    const response = await fetch("/models/model.json", { cache: "no-store" });
    if (!response.ok) throw new Error("model.json could not be loaded");
    cachedModel = await response.json();
  }
  // Words trained on this device are re-read on every load, so a new training
  // is picked up without reloading the page.
  cachedModel.learned = readLearned();
  return cachedModel;
}

function nearestLearnedWord(standardised, learned) {
  if (!learned?.words?.length) return null;
  let best = null;
  for (const word of learned.words) {
    let total = 0;
    for (let i = 0; i < standardised.length; i += 1) total += (standardised[i] - word.prototype[i]) ** 2;
    const distance = Math.sqrt(total);
    if (!best || distance < best.distance) best = { label: word.label, distance, radius: word.radius };
  }
  return best;
}

function softmax(logits) {
  const max = Math.max(...logits);
  const exps = logits.map((value) => Math.exp(value - max));
  const total = exps.reduce((sum, value) => sum + value, 0) || 1;
  return exps.map((value) => value / total);
}

export function classify(vector, model) {
  const size = model.mean.length;
  const standardised = new Array(size);
  for (let i = 0; i < size; i += 1) {
    standardised[i] = (vector[i] - model.mean[i]) / (model.std[i] || 1);
  }

  const logits = model.W.map((row, index) => {
    let sum = model.b?.[index] || 0;
    for (let i = 0; i < size; i += 1) sum += standardised[i] * row[i];
    return sum;
  });

  const probabilities = softmax(logits);
  let best = 0;
  for (let i = 1; i < probabilities.length; i += 1) {
    if (probabilities[i] > probabilities[best]) best = i;
  }

  let distance = Infinity;
  for (const prototype of model.prototypes) {
    let total = 0;
    for (let i = 0; i < size; i += 1) {
      const diff = standardised[i] - prototype[i];
      total += diff * diff;
    }
    distance = Math.min(distance, Math.sqrt(total));
  }

  const rejected = distance > model.reject_distance;

  // A word learned from recordings on this device is used only when it sits
  // clearly closer than the nearest sign of the bundled model.
  const learned = nearestLearnedWord(standardised, model.learned);
  if (learned && learned.distance < learned.radius && learned.distance + 0.1 < distance) {
    return {
      label: learned.label,
      guess: learned.label,
      confidence: Math.max(0.55, Math.min(0.99, 1 - learned.distance / (learned.radius * 2))),
      distance: learned.distance,
      rejected: false,
      origin: "learned",
    };
  }

  return {
    label: rejected ? null : model.labels[best],
    guess: model.labels[best],
    confidence: probabilities[best],
    distance,
    rejected,
    origin: rejected ? null : "bundled",
  };
}

/** Frames vote: a word is only written when `needed` of the last `size` frames agree. */
export class SignVote {
  constructor({ size = 12, needed = 8, cooldownMs = 2500 } = {}) {
    this.size = size;
    this.needed = needed;
    this.cooldownMs = cooldownMs;
    this.window = [];
    this.lastLabel = null;
    this.lastAt = 0;
  }

  push(label) {
    this.window.push(label);
    if (this.window.length > this.size) this.window.shift();
    if (!label) return null;

    const agreements = this.window.filter((value) => value === label).length;
    if (agreements < this.needed) return null;

    const now = Date.now();
    if (this.lastLabel === label && now - this.lastAt < this.cooldownMs) return null;

    this.lastLabel = label;
    this.lastAt = now;
    return label;
  }
}