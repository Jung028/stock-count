/**
 * The hearing step: a recording becomes text. Today that is whisper.cpp's `whisper-server`
 * running on the Mac; a paid speech-to-text service can take its place by being another
 * `Transcriber`.
 */
export type Transcriber = (audio: Uint8Array, mimeType: string, hints: string[]) => Promise<string>;

const HINT_LIMIT = 800;

/** The names to listen for, once each, cut at a name boundary so Whisper takes them all in. */
export function whisperHints(names: string[]): string {
  const seen = new Set<string>();
  const kept: string[] = [];
  let length = 1;
  for (const raw of names) {
    const name = raw.trim().replace(/\s+/g, " ");
    if (!name || seen.has(name.toLowerCase())) continue;
    const added = (kept.length ? 2 : 0) + name.length;
    if (length + added > HINT_LIMIT) break;
    seen.add(name.toLowerCase());
    kept.push(name);
    length += added;
  }
  return kept.length ? `${kept.join(", ")}.` : "";
}

/** Removes the markers Whisper writes for silence and sounds, like "[BLANK_AUDIO]" or "(music)". */
export function cleanTranscript(text: string): string {
  return text.replace(/\[[^\]]*\]|\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
}

export function whisperTranscriber(url: string, fetchFn: typeof fetch = fetch): Transcriber {
  return async (audio, mimeType, hints) => {
    const form = new FormData();
    form.set("file", new File([new Uint8Array(audio)], `speech.${mimeType.includes("mp4") ? "mp4" : mimeType.includes("ogg") ? "ogg" : "webm"}`, { type: mimeType }));
    form.set("response_format", "json");
    form.set("language", "en");
    const prompt = whisperHints(hints);
    if (prompt) form.set("prompt", prompt);
    const response = await fetchFn(`${url.replace(/\/$/, "")}/inference`, { method: "POST", body: form, signal: AbortSignal.timeout(60_000) });
    if (!response.ok) throw new Error(`Whisper error ${response.status}`);
    const data = (await response.json()) as { text?: unknown };
    return cleanTranscript(typeof data.text === "string" ? data.text : "");
  };
}

/** WHISPER_URL picks the server. Unset means whisper-server on this machine; empty turns hearing off. */
export function transcriberFromEnv(env: Record<string, string | undefined> = process.env): Transcriber | null {
  const url = env.WHISPER_URL ?? "http://127.0.0.1:8178";
  return url ? whisperTranscriber(url) : null;
}
