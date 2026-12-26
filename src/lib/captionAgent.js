import { chat, maxIterations, toolDefinition } from "@tanstack/ai";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { gatewayModel } from "@/lib/ai.server";
import { requireUser } from "@/lib/auth-middleware";

const SYSTEM_PROMPT = `You are the caption assistant inside SignBridge, a call app where a deaf person signs and a hearing person speaks. A sign recogniser turns single signs and fingerspelled fragments into rough caption lines. Your job is to join those rough lines into complete, readable sentences the hearing person can follow.

Rules:
- Use only what the lines say. Never invent names, numbers, places or facts that are not there.
- Keep the signer's intent and tone. Add only the small words (articles, pronouns, verbs) that make a line a real sentence.
- One sentence per line, at most five lines, in the order the person signed.
- Reply with the sentences only: no preamble, no bullets, no numbering, no quotation marks, no explanation.
- If the lines are just letters or one word, keep the sentence short and honest rather than guessing a whole idea.
- Never claim to be a human sign language interpreter.`;

// Splits the answer into ready-to-render sentences, dropping any list marker the
// model added despite being told not to.
const toSentences = (text) =>
  String(text || "")
    .split("\n")
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 5);

export const organizeCaptions = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      roomCode: z.string().trim().min(3).max(12),
      lines: z
        .array(
          z.object({
            source: z.enum(["sign", "speech"]),
            text: z.string().trim().min(1).max(200),
          }),
        )
        .min(1)
        .max(12),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();

    // The agent reads the room's own caption stream, so it can see more than the
    // window the call handed it.
    const readRoomCaptions = toolDefinition({
      name: "readRoomCaptions",
      description:
        "The newest rough caption lines of this call room, oldest first. Call it when the lines you were given are not enough to write a correct sentence.",
      inputSchema: z.object({ limit: z.coerce.number().min(4).max(40).optional() }),
    }).server(async ({ limit }) => {
      const page = await base44.entities.Caption.filter(
        { roomCode: data.roomCode },
        { sort: "created_date", limit: Math.min(limit || 20, 40) },
      );
      return {
        lines: (page.items || []).map((item) => `${item.source === "sign" ? "signed" : "spoken"}: ${item.text}`),
      };
    });

    const rough = data.lines
      .map((line) => `${line.source === "sign" ? "signed" : "spoken"}: ${line.text}`)
      .join("\n");

    const answer = await chat({
      adapter: gatewayModel(base44),
      systemPrompts: [SYSTEM_PROMPT],
      messages: [
        {
          role: "user",
          content: `These are the newest caption lines of the call, oldest first:\n${rough}\n\nWrite what the person signed as complete sentences.`,
        },
      ],
      tools: [readRoomCaptions],
      agentLoopStrategy: maxIterations(3),
      stream: false,
    });

    return { sentences: toSentences(answer) };
  });