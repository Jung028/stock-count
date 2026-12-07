import { hearServerFn } from "~/server/voice";
import { readAsDataUrl } from "./photo";

/** What was said: Whisper's reading of the recording when it can, else the browser's words. */
export async function heardText({ words, audio }: { words: string; audio: Blob | null }): Promise<string> {
  if (audio && audio.size > 0) {
    try {
      const { text } = await hearServerFn({ data: { audio: await readAsDataUrl(audio), mimeType: audio.type } });
      if (text?.trim()) return text;
    } catch {
      // Whisper is optional: fall back to the browser's words.
    }
  }
  return words;
}
