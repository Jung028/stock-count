/**
 * Listening through the browser's own speech recognition (FR-01).
 * It keeps listening until stop(), shows the words as they are heard, and starts the
 * recognizer again when the browser ends it by itself after a pause.
 */
export interface SpeechInput {
  /** Starts listening. `onWords` gets everything heard so far, each time it changes. */
  start(onWords: (words: string) => void): void;
  /** Stops listening and gives everything heard. */
  stop(): Promise<string>;
  /** Called once if listening cannot go on, such as when the microphone is refused. */
  onError(cb: (message: string) => void): void;
}

type ResultList = ArrayLike<ArrayLike<{ transcript: string }>>;

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: ((event: { results: ResultList }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function join(parts: string[]): string {
  return parts.map((part) => part.trim()).filter(Boolean).join(" ");
}

function textOf(results: ResultList): string {
  const parts: string[] = [];
  for (let i = 0; i < results.length; i++) parts.push(results[i]?.[0]?.transcript ?? "");
  return join(parts);
}

const ERRORS: Record<string, string> = {
  "not-allowed": "The microphone is blocked. Allow it in your browser settings, or type instead.",
  "service-not-allowed": "Speech is turned off on this device. Type instead.",
  "audio-capture": "No microphone was found. Type instead.",
};

export function createSpeechInput(ctor: SpeechRecognitionCtor | null = getSpeechRecognitionCtor()): SpeechInput {
  if (!ctor) {
    throw new Error("The Web Speech API is not available in this browser (NFR-11: fall back to typing)");
  }
  const recognition = new ctor();
  recognition.continuous = true;
  recognition.interimResults = true;
  if (typeof navigator !== "undefined" && navigator.language) recognition.lang = navigator.language;

  /** Words from earlier sessions, when the browser ended one and we started again. */
  const earlier: string[] = [];
  let current = "";
  let active = false;
  let finish: ((words: string) => void) | null = null;
  let reportError: (message: string) => void = () => {};

  const heard = () => join([...earlier, current]);

  recognition.onerror = (event) => {
    const message = ERRORS[event.error];
    if (!message) return; // "no-speech" and "aborted" just end the session; onend handles it.
    active = false;
    reportError(message);
  };

  recognition.onend = () => {
    if (active) {
      if (current) earlier.push(current);
      current = "";
      recognition.start();
      return;
    }
    finish?.(heard());
    finish = null;
  };

  return {
    start(onWords) {
      active = true;
      earlier.length = 0;
      current = "";
      recognition.onresult = (event) => {
        current = textOf(event.results);
        onWords(heard());
      };
      recognition.start();
    },
    stop() {
      return new Promise((resolve) => {
        if (!active) {
          resolve(heard());
          return;
        }
        active = false;
        finish = resolve;
        recognition.stop();
      });
    },
    onError(cb) {
      reportError = cb;
    },
  };
}
