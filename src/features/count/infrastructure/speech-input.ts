export interface SpeechInput {
  start(): void;
  stop(): void;
  onText(cb: (text: string) => void): void;
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function createSpeechInput(): SpeechInput {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    throw new Error("The Web Speech API is not available in this browser (NFR-11: fall back to typing)");
  }
  const recognition = new Ctor();
  recognition.continuous = false;
  recognition.interimResults = false;

  return {
    start() {
      recognition.start();
    },
    stop() {
      recognition.stop();
    },
    onText(cb) {
      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript;
        if (transcript) cb(transcript);
      };
    },
  };
}
