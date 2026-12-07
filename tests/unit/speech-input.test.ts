import { expect, test } from "bun:test";
import { createSpeechInput } from "~/features/count/infrastructure/speech-input";

type Result = { transcript: string }[] & { isFinal?: boolean };

/** A stand-in for the browser recognizer that the test drives by hand. */
class FakeRecognizer {
  static all: FakeRecognizer[] = [];
  continuous = false;
  interimResults = false;
  lang = "";
  starts = 0;
  onresult: ((event: { results: Result[] }) => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  constructor() {
    FakeRecognizer.all.push(this);
  }
  start() {
    this.starts++;
  }
  stop() {
    this.onend?.();
  }
  say(...parts: [string, boolean][]) {
    this.onresult?.({ results: parts.map(([text, final]) => Object.assign([{ transcript: text }], { isFinal: final })) });
  }
}

const fresh = () => {
  FakeRecognizer.all = [];
  return createSpeechInput(FakeRecognizer as never);
};

test("keeps listening, shows words as they come, and Stop gives the whole sentence", async () => {
  const speech = fresh();
  const seen: string[] = [];
  speech.start((words) => seen.push(words));
  const rec = FakeRecognizer.all[0]!;
  expect(rec.continuous).toBe(true);
  expect(rec.interimResults).toBe(true);
  rec.say(["kopi powder", false]);
  rec.say(["kopi powder sixteen packs", true], ["condensed", false]);
  expect(seen).toEqual(["kopi powder", "kopi powder sixteen packs condensed"]);
  expect(await speech.stop()).toBe("kopi powder sixteen packs condensed");
});

test("when the browser ends by itself it starts again and keeps what was heard", async () => {
  const speech = fresh();
  speech.start(() => {});
  const rec = FakeRecognizer.all[0]!;
  rec.say(["kopi powder sixteen packs", true]);
  rec.onend?.();
  expect(rec.starts).toBe(2);
  rec.say(["condensed milk two cartons", true]);
  expect(await speech.stop()).toBe("kopi powder sixteen packs condensed milk two cartons");
});

test("a refused microphone stops for good and reports it", async () => {
  const speech = fresh();
  const errors: string[] = [];
  speech.onError((message) => errors.push(message));
  speech.start(() => {});
  const rec = FakeRecognizer.all[0]!;
  rec.onerror?.({ error: "not-allowed" });
  rec.onend?.();
  expect(rec.starts).toBe(1);
  expect(errors[0]).toMatch(/microphone/i);
  expect(await speech.stop()).toBe("");
});
