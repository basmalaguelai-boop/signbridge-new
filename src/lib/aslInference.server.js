// The recognition backend contract.
//
// SignBridge does not train models on Base44: the app runs on Cloudflare
// Workers, with no GPU, no filesystem and no Python. A trained temporal model
// runs outside the app (see ml-backend/) and is reached through one endpoint.
// Until that endpoint is configured and ready, the app says so instead of
// pretending to recognise more than its bundled on-device model does.

import { secrets } from "base44:runtime";

const TIMEOUT_MS = 4500;
const PROBE_TIMEOUT_MS = 3000;

const endpoint = () => secrets.get("ASL_INFERENCE_URL") || "";

function authHeaders() {
  const key = secrets.get("ASL_INFERENCE_KEY");
  return key ? { authorization: `Bearer ${key}` } : {};
}

// ASL_INFERENCE_URL points at /v1/recognize; /health sits beside it.
function baseUrl(url) {
  try {
    const parsed = new URL(url);
    parsed.pathname = parsed.pathname.replace(/\/v1\/recognize\/?$/, "");
    return parsed.toString().replace(/\/$/, "");
  } catch {
    return "";
  }
}

/** What the app knows about the backend without calling it. Safe to return publicly. */
export function backendStatus() {
  const url = endpoint();
  let host = null;
  if (url) {
    try {
      host = new URL(url).host;
    } catch {
      host = "invalid URL";
    }
  }
  return {
    configured: Boolean(url),
    url: host,
    contract: {
      method: "POST",
      body: {
        frames: "[{t: ms, l: 63 numbers|null, r: 63 numbers|null}]",
        fps: "number",
        dominance: "left | right",
        context: "array of recent sentences",
      },
      response: {
        signs: "[{gloss, confidence, start, end, uncertain}]",
        fingerspelling: "[{text, confidence, start, end}]",
        unknown: "segments the model could not name",
      },
    },
  };
}

/** Asks the service whether it is actually ready to recognise. */
export async function probeBackend() {
  const url = endpoint();
  if (!url) {
    return { configured: false, reachable: false, ready: false, reason: "ASL_INFERENCE_URL is not set" };
  }

  const base = baseUrl(url);
  if (!base) {
    return { configured: true, reachable: false, ready: false, reason: "ASL_INFERENCE_URL is not a valid URL" };
  }

  try {
    const response = await fetch(`${base}/health`, {
      headers: authHeaders(),
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    if (!response.ok) {
      return { configured: true, reachable: true, ready: false, reason: `the service answered ${response.status}` };
    }
    const body = await response.json();
    // The live landmark path needs its own checkpoint, so it reports its own
    // readiness. A loaded video-translation module does not make it ready.
    const landmark = body?.modules?.isolated;
    return {
      configured: true,
      reachable: true,
      ready: Boolean(body?.landmark_ready),
      model: landmark?.model ? String(landmark.model).slice(0, 60) : null,
      vocabulary: 0,
      fingerspelling: body?.modules?.fingerspell?.state === "loaded",
      reason: String(body?.landmark_reason || body?.reason || "").slice(0, 160),
    };
  } catch (error) {
    return {
      configured: true,
      reachable: false,
      ready: false,
      reason: error?.name === "TimeoutError" ? "the service did not answer in time" : "the service is unreachable",
    };
  }
}

const clamp01 = (value) => Math.max(0, Math.min(1, Number(value) || 0));
const whole = (value) => Math.max(0, Math.round(Number(value) || 0));

/**
 * Sends one window of landmarks and returns the signs it contains.
 * Returns null when no backend is configured, so the caller can fall back.
 */
export async function recognizeWindow({ frames, fps = 30, dominance = "right", context = [] }) {
  const url = endpoint();
  if (!url) return null;

  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...authHeaders() },
    body: JSON.stringify({ frames, fps, dominance, context }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  const body = await response.json().catch(() => ({}));

  // The service answers 503 when it has no weights: that is a state, not a fault.
  if (response.status === 503) {
    return {
      ready: false,
      reason: String(body?.detail || "the model is not loaded").slice(0, 160),
      signs: [],
      fingerspelling: [],
      unknown: 0,
      latencyMs: 0,
    };
  }
  if (!response.ok) throw new Error(`The inference backend answered ${response.status}.`);

  return {
    ready: true,
    model: body?.model ? String(body.model).slice(0, 60) : null,
    signs: (Array.isArray(body?.signs) ? body.signs : []).slice(0, 24).map((sign) => ({
      gloss: String(sign?.gloss || "").slice(0, 40),
      confidence: clamp01(sign?.confidence),
      start: whole(sign?.start),
      end: whole(sign?.end),
      uncertain: Boolean(sign?.uncertain),
    })),
    fingerspelling: (Array.isArray(body?.fingerspelling) ? body.fingerspelling : []).slice(0, 8).map((run) => ({
      text: String(run?.text || "").slice(0, 40),
      confidence: clamp01(run?.confidence),
      start: whole(run?.start),
      end: whole(run?.end),
    })),
    unknown: whole(body?.unknown),
    latencyMs: whole(body?.latency_ms),
  };
}