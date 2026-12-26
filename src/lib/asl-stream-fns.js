// The two endpoints the app uses to reach the trained model.
//
// Recognition runs during calls that anyone can join without an account, so
// these handlers are deliberately open — the same promise the rest of the call
// makes. No credits are spent here, the service holds its own key, and every
// input is bounded: a fixed number of frames, each exactly 63 numbers per hand.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { backendStatus, probeBackend, recognizeWindow } from "@/lib/aslInference.server";

const Hand = z.array(z.number().finite()).length(63).nullable();

const Frame = z.object({
  t: z.number().finite(),
  l: Hand,
  r: Hand,
});

/** Whether the trained model is connected and loaded. */
export const getInferenceStatus = createServerFn({ method: "GET" }).handler(async () => ({
  ...backendStatus(),
  health: await probeBackend(),
}));

/** One window of landmarks → the signs in it, with timing and confidence. */
export const recognizeSignWindow = createServerFn({ method: "POST" })
  .validator(
    z.object({
      frames: z.array(Frame).min(6).max(120),
      fps: z.number().min(1).max(120).optional(),
      dominance: z.enum(["left", "right"]).optional(),
      context: z.array(z.string().trim().max(160)).max(3).optional(),
    }),
  )
  .handler(async ({ data }) => recognizeWindow(data));