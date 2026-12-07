import { createServerFn } from "@tanstack/react-start";
import { transcriberFromEnv } from "~/shared/infrastructure/transcriber";
import { hintNames } from "./internal/hint-names";

/**
 * Hears a recording with Whisper, using the app's own names as hints.
 * Null when Whisper is off, not running, or heard nothing: the screen then uses the browser's words.
 */
export const hearServerFn = createServerFn({ method: "POST" })
  .validator((data: { audio: string; mimeType: string }) => data)
  .handler(async ({ data }): Promise<{ text: string | null }> => {
    const hear = transcriberFromEnv();
    if (!hear) return { text: null };
    try {
      const audio = Buffer.from(data.audio.slice(data.audio.indexOf(",") + 1), "base64");
      if (audio.length === 0) return { text: null };
      const text = await hear(new Uint8Array(audio), data.mimeType || "audio/webm", await hintNames());
      return { text: text || null };
    } catch (err) {
      console.warn(`Whisper not used: ${err instanceof Error ? err.message : String(err)}`);
      return { text: null };
    }
  });
