// The app's two calls to the deployed models: ask what is loaded, and translate
// one uploaded clip. Both run on the server so the key stays there.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { configuration, fetchHealth, MAX_BYTES, sendClip } from "@/lib/translate.server";

/** Which models the backend reports as loaded, and what each cannot do. */
export const getModelStatus = createServerFn({ method: "GET" }).handler(async () => ({
  ...configuration(),
  health: await fetchHealth(),
}));

/**
 * One clip → one English sentence.
 *
 * The clip is uploaded to private storage by the browser first; this handler
 * signs that file, reads it once, and forwards it. The bytes never pass through
 * the browser as JSON and the backend key is never exposed.
 */
export const translateRecording = createServerFn({ method: "POST" })
  .validator(
    z.object({
      file_uri: z.string().min(3).max(400),
      filename: z.string().max(120).optional(),
      contentType: z.string().max(80).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const client = context.getBase44();

    let signedUrl;
    try {
      const signed = await client.asServiceRole.integrations.Core.CreateFileSignedUrl({
        file_uri: data.file_uri,
        expires_in: 120,
      });
      signedUrl = signed?.signed_url;
    } catch {
      return { ok: false, reason: "the uploaded clip could not be read back from storage." };
    }
    if (!signedUrl) {
      return { ok: false, reason: "the uploaded clip could not be read back from storage." };
    }

    let bytes;
    try {
      const download = await fetch(signedUrl, { signal: AbortSignal.timeout(30000) });
      if (!download.ok) throw new Error("download failed");
      bytes = new Uint8Array(await download.arrayBuffer());
    } catch {
      return { ok: false, reason: "the uploaded clip could not be downloaded." };
    }

    if (!bytes.byteLength) {
      return { ok: false, reason: "the uploaded file is empty." };
    }
    if (bytes.byteLength > MAX_BYTES) {
      return { ok: false, reason: `the clip is larger than ${Math.round(MAX_BYTES / 1024 / 1024)} MB.` };
    }

    return sendClip(bytes, data.filename, data.contentType);
  });