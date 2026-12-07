import { expect, test } from "bun:test";
import { startListening } from "~/features/count/infrastructure/listen";
import type { SpeechInput } from "~/features/count/infrastructure/speech-input";

function fakeSpeech(words: string) {
  let fail: (message: string) => void = () => {};
  const speech: SpeechInput & { fail: (message: string) => void } = {
    start: (onWords) => onWords(words),
    stop: async () => words,
    onError: (cb) => {
      fail = cb;
    },
    fail: (message) => fail(message),
  };
  return speech;
}

const recording = (blob: Blob | null) => async () => ({ stop: async () => blob });

test("records and previews together; Stop gives both the words and the audio", async () => {
  const seen: string[] = [];
  const audio = new Blob(["x"], { type: "audio/webm" });
  const listener = await startListening({ onWords: (w) => seen.push(w), onError: () => {}, speech: () => fakeSpeech("i need chicken rice"), record: recording(audio) });
  expect(seen).toEqual(["i need chicken rice"]);
  expect(await listener!.stop()).toEqual({ words: "i need chicken rice", audio });
});

test("if the preview fails while recording works, listening carries on without an error", async () => {
  const errors: string[] = [];
  const speech = fakeSpeech("");
  const audio = new Blob(["x"]);
  const listener = await startListening({ onWords: () => {}, onError: (m) => errors.push(m), speech: () => speech, record: recording(audio) });
  speech.fail("No microphone was found.");
  expect(errors).toEqual([]);
  expect((await listener!.stop()).audio).toBe(audio);
});

test("without a recording, a recognizer error is reported as before", async () => {
  const errors: string[] = [];
  const speech = fakeSpeech("");
  await startListening({ onWords: () => {}, onError: (m) => errors.push(m), speech: () => speech, record: async () => null });
  speech.fail("The microphone is blocked.");
  expect(errors).toEqual(["The microphone is blocked."]);
});

test("works with recording only when the browser has no recognizer, and gives up when it has neither", async () => {
  const audio = new Blob(["x"]);
  const noSpeech = () => {
    throw new Error("no speech");
  };
  const listener = await startListening({ onWords: () => {}, onError: () => {}, speech: noSpeech, record: recording(audio) });
  expect(await listener!.stop()).toEqual({ words: "", audio });
  expect(await startListening({ onWords: () => {}, onError: () => {}, speech: noSpeech, record: async () => null })).toBeNull();
});
