import { expect, test } from "bun:test";
import { cleanTranscript, transcriberFromEnv, whisperHints, whisperTranscriber } from "~/shared/infrastructure/transcriber";

test("hints list each name once, and stop at a name boundary within the limit", () => {
  expect(whisperHints(["Kopi Powder", "kopi powder", " Teh Peng ", ""])).toBe("Kopi Powder, Teh Peng.");
  const many = Array.from({ length: 200 }, (_, i) => `Item number ${i}`);
  const hint = whisperHints(many);
  expect(hint.length).toBeLessThanOrEqual(800);
  expect(hint.endsWith(".")).toBe(true);
  for (const part of hint.slice(0, -1).split(", ")) expect(part).toMatch(/^Item number \d+$/);
});

test("silence markers and extra spaces are removed", () => {
  expect(cleanTranscript(" [BLANK_AUDIO] ")).toBe("");
  expect(cleanTranscript(" Hainanese chicken rice, 30 boxes. (music) ")).toBe("Hainanese chicken rice, 30 boxes.");
});

test("sends the audio and the hint to whisper-server and returns its text", async () => {
  let sent: { url: string; form: FormData } | null = null;
  const fakeFetch = (async (url: string, init: RequestInit) => {
    sent = { url, form: init.body as FormData };
    return new Response(JSON.stringify({ text: " Hainanese Chicken Rice, 30 boxes.\n" }));
  }) as unknown as typeof fetch;
  const hear = whisperTranscriber("http://127.0.0.1:8178", fakeFetch);
  const text = await hear(new Uint8Array([1, 2, 3]), "audio/webm", ["Hainanese Chicken Rice", "Kopi"]);
  expect(text).toBe("Hainanese Chicken Rice, 30 boxes.");
  expect(sent!.url).toBe("http://127.0.0.1:8178/inference");
  expect(sent!.form.get("prompt")).toBe("Hainanese Chicken Rice, Kopi.");
  expect(sent!.form.get("language")).toBe("en");
  expect(sent!.form.get("response_format")).toBe("json");
  expect((sent!.form.get("file") as File).type).toBe("audio/webm");
});

test("a server error is an error, so the recognizer's words are used instead", async () => {
  const failing = (async () => new Response("no", { status: 500 })) as unknown as typeof fetch;
  await expect(whisperTranscriber("http://x", failing)(new Uint8Array([1]), "audio/webm", [])).rejects.toThrow();
});

test("WHISPER_URL picks the server; empty turns hearing off; unset means the Mac's own", () => {
  expect(transcriberFromEnv({ WHISPER_URL: "" })).toBeNull();
  expect(transcriberFromEnv({ WHISPER_URL: "http://box:9000" })).not.toBeNull();
  expect(transcriberFromEnv({})).not.toBeNull();
});
