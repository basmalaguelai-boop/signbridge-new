// Talking to the deployed inference backend.
//
// The URL and the key live in the app's secrets and never reach the browser:
// the browser uploads a clip to private storage, and this server module signs
// it, reads it once, and forwards it to the backend that holds the models.

import { secrets } from "base44:runtime";

const PROBE_TIMEOUT_MS = 9000;
const TRANSLATE_TIMEOUT_MS = 120000;

export const MAX_BYTES = 25 * 1024 * 1024;

const endpoint = () => secrets.get("ASL_INFERENCE_URL") || "";
const apiKey = () => secrets.get("ASL_INFERENCE_KEY") || "";

/** The configured URL may point at one endpoint; /health sits beside it. */
export function baseUrl() {
  const url = endpoint();
  if (!url) return "";
  try {
    const parsed = new URL(url);
    parsed.pathname = parsed.pathname.replace(/\/(v1\/translate\/video|v1\/recognize)\/?$/, "");
    parsed.search = "";
    return parsed.toString().replace(/\/$/, "");
  } catch {
    return "";
  }
}

export function configuration() {
  const base = baseUrl();
  let host = null;
  if (base) {
    try {
      host = new URL(base).host;
    } catch {
      host = "invalid URL";
    }
  }
  return { configured: Boolean(base), host, hasKey: Boolean(apiKey()) };
}

const short = (value, limit = 400) => String(value ?? "").slice(0, limit);

/** What the backend says about its own models. Never inferred from config. */
export async function fetchHealth() {
  const base = baseUrl();
  if (!base) {
    return { configured: false, reachable: false, ready: false, reason: "ASL_INFERENCE_URL is not set", modules: {} };
  }

  try {
    const response = await fetch(`${base}/health`, {
      headers: apiKey() ? { authorization: `Bearer ${apiKey()}` } : {},
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    const body = await response.json().catch(() => ({}));

    if (!response.ok) {
      return {
        configured: true,
        reachable: true,
        ready: false,
        reason: `the backend answered ${response.status}`,
        modules: {},
      };
    }

    const modules = {};
    for (const [name, state] of Object.entries(body?.modules || {})) {
      modules[name] = {
        model: short(state?.model, 60),
        title: short(state?.title, 120),
        state: state?.state === "loaded" ? "loaded" : "unavailable",
        reason: short(state?.reason, 300),
        license: short(state?.license, 40),
        labels: short(state?.labels, 30),
        can: short(state?.can, 200),
        cannot: short(state?.cannot, 240),
        notes: (Array.isArray(state?.notes) ? state.notes : []).slice(0, 6).map((note) => short(note, 300)),
      };
    }

    return {
      configured: true,
      reachable: true,
      ready: Boolean(body?.ready),
      device: short(body?.device, 20),
      reason: short(body?.reason, 400),
      modules,
    };
  } catch (error) {
    return {
      configured: true,
      reachable: false,
      ready: false,
      reason:
        error?.name === "TimeoutError"
          ? "the backend did not answer in time (a cold GPU can take a minute to wake)"
          : "the backend is unreachable",
      modules: {},
    };
  }
}

const clamp01 = (value) => Math.max(0, Math.min(1, Number(value) || 0));
const whole = (value) => Math.max(0, Math.round(Number(value) || 0));

/** Send one clip. Returns the backend's answer, or why there is none. */
export async function sendClip(bytes, filename, contentType) {
  const base = baseUrl();
  if (!base) {
    return { ok: false, reason: "ASL_INFERENCE_URL is not set in this app's secrets." };
  }
  if (!apiKey()) {
    return { ok: false, reason: "ASL_INFERENCE_KEY is not set in this app's secrets." };
  }
  if (bytes.byteLength > MAX_BYTES) {
    return { ok: false, reason: `the clip is larger than ${Math.round(MAX_BYTES / 1024 / 1024)} MB.` };
  }

  const form = new FormData();
  form.append("file", new File([bytes], filename || "clip.mp4", { type: contentType || "video/mp4" }));

  let response;
  try {
    response = await fetch(`${base}/v1/translate/video`, {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey()}` },
      body: form,
      signal: AbortSignal.timeout(TRANSLATE_TIMEOUT_MS),
    });
  } catch (error) {
    return {
      ok: false,
      reason:
        error?.name === "TimeoutError"
          ? "the backend took longer than two minutes. A 2B model on a cold GPU can need more time than that."
          : "the backend is unreachable.",
    };
  }

  const body = await response.json().catch(() => ({}));

  if (response.status === 503) {
    return { ok: false, notReady: true, reason: short(body?.detail, 400) || "no model is loaded on the backend." };
  }
  if (response.status === 401) {
    return { ok: false, reason: "the backend rejected the key: ASL_INFERENCE_KEY does not match it." };
  }
  if (!response.ok) {
    return { ok: false, reason: short(body?.detail, 400) || `the backend answered ${response.status}.` };
  }

  const quality = {};
  for (const [name, value] of Object.entries(body?.quality || {})) {
    if (typeof value === "number" && Number.isFinite(value)) quality[short(name, 24)] = value;
  }

  return {
    ok: true,
    translated: Boolean(body?.translated),
    sentence: short(body?.sentence, 600),
    confidence: body?.confidence == null ? null : clamp01(body.confidence),
    modulesUsed: (Array.isArray(body?.modules_used) ? body.modules_used : []).map((name) => short(name, 24)),
    frames: whole(body?.frames),
    seconds: Number(body?.seconds) || 0,
    latencyMs: whole(body?.latency_ms),
    signs: (Array.isArray(body?.signs) ? body.signs : []).slice(0, 8).map((sign) => ({
      gloss: short(sign?.gloss, 40),
      confidence: clamp01(sign?.confidence),
      uncertain: Boolean(sign?.uncertain),
    })),
    quality,
    warnings: (Array.isArray(body?.warnings) ? body.warnings : []).slice(0, 10).map((note) => short(note, 320)),
    reason: short(body?.reason, 300),
  };
}