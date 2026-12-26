// Server side of the recognition and knowledge layer.
//
// Everything here reports what was measured. There is no placeholder accuracy:
// numbers come from stored recognition logs, and a metric with no samples is
// returned as null so the dashboard can say "not measured yet".

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { backendStatus, probeBackend } from "@/lib/aslInference.server";
import { allEntries } from "@/lib/asl/vocabulary";

// The vocabulary the app ships with, with any stored entry laid over it. A
// stored row is how a dataset or a reviewer upgrades a sign from "no data" to
// "validated"; nothing needs seeding for the base to be complete.
function mergeKnowledge(stored = []) {
  const map = new Map();
  for (const entry of allEntries()) map.set(`${entry.category}:${entry.gloss}`, entry);
  for (const row of stored) {
    const key = `${row.category}:${row.gloss}`;
    map.set(key, { ...(map.get(key) || {}), ...row });
  }
  return [...map.values()];
}

const tally = (entries, field) => {
  const counts = {};
  for (const entry of entries) counts[entry[field]] = (counts[entry[field]] || 0) + 1;
  return counts;
};

// English is the only output language in this phase: the effort belongs in
// recognising what was signed, not in translating the result further.
const LANGUAGES = ["en"];

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
};

/** Everything the administration dashboard shows, in one round trip. */
export const getRecognitionOverview = createServerFn({ method: "GET" }).handler(async ({ context }) => {
  const base44 = context.getBase44();

  const [storedEntries, models, pending] = await Promise.all([
    base44.entities.SignEntry.list({ limit: 500 }),
    base44.entities.ModelVersion.list("-created_date", 12),
    base44.entities.SignCorrection.count({ status: "pending" }),
  ]);

  const knowledge = mergeKnowledge(storedEntries.items || []);
  const statusCounts = tally(knowledge, "status");
  const categoryCounts = tally(knowledge, "category");
  const byStatus = Object.entries(statusCounts).map(([status, count]) => ({ status, count }));
  const byCategory = Object.entries(categoryCounts).map(([category, count]) => ({ category, count }));

  let user = null;
  try {
    user = await base44.auth.me();
  } catch {
    user = null;
  }
  const isAdmin = user?.role === "admin";

  // Recognition logs are admin-only data, so the performance figures are read
  // with the service role and only ever returned to an admin.
  let performance = null;
  if (isAdmin) {
    const logs = await base44.asServiceRole.entities.RecognitionLog.list("-created_date", 400);
    const latencies = logs.map((log) => log.latencyMs).filter((value) => typeof value === "number" && value > 0);
    const misread = {};
    for (const log of logs) {
      if (log.status !== "accepted" && log.gloss) misread[log.gloss] = (misread[log.gloss] || 0) + 1;
    }
    performance = {
      samples: logs.length,
      accepted: logs.filter((log) => log.status === "accepted").length,
      uncertain: logs.filter((log) => log.status === "uncertain").length,
      unsupported: logs.filter((log) => log.status === "unsupported").length,
      medianLatencyMs: latencies.length ? median(latencies) : null,
      misread: Object.entries(misread)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([gloss, count]) => ({ gloss, count })),
    };
  }

  return {
    isAdmin,
    status: byStatus,
    categories: byCategory,
    models,
    pendingCorrections: pending,
    performance,
    backend: { ...backendStatus(), health: await probeBackend() },
  };
});

/** One page of the knowledge base, filtered on the server. */
export const listSignEntries = createServerFn({ method: "GET" })
  .validator(
    z.object({
      category: z.string().trim().max(30).optional(),
      status: z.enum(["validated", "experimental", "unsupported"]).optional(),
      q: z.string().trim().max(30).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const stored = await context.getBase44().entities.SignEntry.list({ limit: 500 });
    const search = (data.q || "").toUpperCase();

    return mergeKnowledge(stored.items || [])
      .filter((entry) => !data.category || entry.category === data.category)
      .filter((entry) => !data.status || entry.status === data.status)
      .filter((entry) => !search || String(entry.gloss).includes(search))
      .sort((a, b) => String(a.gloss).localeCompare(String(b.gloss)))
      .slice(0, 80);
  });

/** A signer's correction, with their explicit consent to reuse it. */
export const submitCorrection = createServerFn({ method: "POST" })
  .validator(
    z.object({
      gloss: z.string().trim().min(1).max(40),
      suggested: z.string().trim().min(1).max(60),
      confidence: z.coerce.number().min(0).max(1).optional(),
      context: z.string().trim().max(240).optional(),
      consented: z.literal(true),
    }),
  )
  .handler(async ({ data, context }) =>
    context.getBase44().entities.SignCorrection.create({
      gloss: data.gloss.toUpperCase(),
      suggested: data.suggested,
      confidence: data.confidence,
      context: data.context,
      consented: true,
      status: "pending",
    }),
  );

/** The review queue. Admins only — enforced here, not only in the page. */
export const listCorrections = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    if (context.user?.role !== "admin") throw new Error("Only an administrator can review corrections.");
    const page = await context.getBase44().entities.SignCorrection.filter(
      { status: "pending" },
      { sort: "-created_date", limit: 40 },
    );
    return page.items || [];
  });

export const reviewCorrection = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().min(1),
      status: z.enum(["validated", "rejected"]),
      reviewerNote: z.string().trim().max(240).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    if (context.user?.role !== "admin") throw new Error("Only an administrator can review corrections.");
    return context.getBase44().entities.SignCorrection.update(data.id, {
      status: data.status,
      reviewerNote: data.reviewerNote,
    });
  });

/** Records one reading, so latency and accuracy come from real use. */
export const logRecognition = createServerFn({ method: "POST" })
  .validator(
    z.object({
      gloss: z.string().trim().max(40).optional(),
      confidence: z.coerce.number().min(0).max(1).optional(),
      latencyMs: z.coerce.number().min(0).max(60000).optional(),
      source: z.enum(["sign", "letter", "learned", "external"]).optional(),
      status: z.enum(["accepted", "uncertain", "unsupported"]),
      roomCode: z.string().trim().max(12).optional(),
      language: z.enum(LANGUAGES).optional(),
    }),
  )
  .handler(async ({ data, context }) => context.getBase44().entities.RecognitionLog.create(data));

const INTERPRET_SCHEMA = {
  type: "object",
  properties: {
    sentence: {
      type: "string",
      description: "The meaning of the signed utterance as one natural English sentence.",
    },
    translation: {
      type: "string",
      description: "The same meaning in the requested output language, written the way a native speaker would say it.",
    },
    uncertain: {
      type: "array",
      items: { type: "string" },
      description: "The glosses the reading is unsure about, copied exactly as given.",
    },
    alternatives: {
      type: "array",
      items: {
        type: "object",
        properties: {
          text: { type: "string", description: "A different sentence this reading could mean." },
          why: { type: "string", description: "Why the ambiguity exists." },
        },
        required: ["text", "why"],
      },
      description: "At most two alternative readings, only when the glosses genuinely allow them.",
    },
    safety: {
      type: "string",
      enum: ["none", "medical", "emergency"],
      description: "Set when the utterance concerns health or an emergency.",
    },
    notes: {
      type: "string",
      description: "One short note on what in the ASL structure was resolved, or empty.",
    },
  },
  required: ["sentence", "translation", "uncertain", "alternatives", "safety"],
};

const LANGUAGE_NAME = { en: "English", fr: "French", ar: "Arabic" };

const SYSTEM_PROMPT = `You are the language layer of SignBridge, a two-way call app for Deaf and hearing people.

Input: a short sequence of ASL glosses produced by a sign recogniser, in the order they were signed, each with a confidence. Glosses are labels for signs, not English words.

Rules:
- ASL is its own language. Read the glosses as ASL, not as English word order: topic-comment structure, time indicators first, no articles or copulas, pronouns that point spatially, verbs whose direction carries subject and object, negation and question types carried by the face and head.
- Produce the MEANING as one natural sentence in English, then the same meaning in the requested output language. Do not translate word for word.
- Use only what the glosses support. Never invent names, numbers, places, reasons or facts.
- Any gloss with confidence below 0.6, or that you cannot read confidently, goes in "uncertain" and must not become a confident claim.
- Offer an alternative reading only where the glosses genuinely allow another meaning.
- Set "safety" to medical or emergency when the utterance concerns health or danger.
- You are not an interpreter and never claim to be one. Keep notes short or empty.`;

/** ASL gloss sequence → natural sentence + translation, with its uncertainty kept visible. */
export const interpretSigns = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      lines: z
        .array(
          z.object({
            text: z.string().trim().min(1).max(120),
            confidence: z.coerce.number().min(0).max(1).optional(),
          }),
        )
        .min(1)
        .max(16),
      language: z.enum(LANGUAGES),
      context: z.array(z.string().trim().max(200)).max(4).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const glosses = data.lines
      .map((line) => `${line.text}${typeof line.confidence === "number" ? ` (confidence ${line.confidence.toFixed(2)})` : ""}`)
      .join(" · ");

    const history = data.context?.length
      ? `\nEarlier sentences of this conversation, oldest first:\n${data.context.map((line) => `- ${line}`).join("\n")}\n`
      : "";

    const answer = await context.getBase44().asServiceRole.integrations.Core.InvokeLLM({
      prompt: `Signed glosses, in order:\n${glosses}\n${history}\nOutput language: ${LANGUAGE_NAME[data.language]}.\n\nWrite what the person meant.`,
      response_json_schema: INTERPRET_SCHEMA,
    });

    const safety = ["medical", "emergency"].includes(answer?.safety) ? answer.safety : "none";
    return {
      sentence: String(answer?.sentence || "").slice(0, 400),
      translation: String(answer?.translation || "").slice(0, 400),
      uncertain: Array.isArray(answer?.uncertain) ? answer.uncertain.slice(0, 6).map(String) : [],
      alternatives: Array.isArray(answer?.alternatives)
        ? answer.alternatives.slice(0, 2).map((item) => ({ text: String(item?.text || ""), why: String(item?.why || "") }))
        : [],
      safety,
      notes: String(answer?.notes || "").slice(0, 200),
    };
  });