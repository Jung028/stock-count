import { createSpeechInput, type SpeechInput } from "./speech-input";
import { startRecording, type Recording } from "./audio-recorder";

export interface Listener {
  /** Stops listening: the recognizer's words (the live preview) and the recording, if there is one. */
  stop(): Promise<{ words: string; audio: Blob | null }>;
}

/**
 * Listening for the mic button. The recording is what gets heard properly (Whisper);
 * the browser recognizer only shows the words live, and stands in when there is no recording.
 * Null when this browser can do neither.
 */
export async function startListening({
  onWords,
  onError,
  speech = createSpeechInput,
  record = startRecording,
}: {
  onWords: (words: string) => void;
  onError: (message: string) => void;
  speech?: () => SpeechInput;
  record?: () => Promise<Recording | null>;
}): Promise<Listener | null> {
  const recording = await record();
  let input: SpeechInput | null = null;
  try {
    input = speech();
  } catch {
    input = null;
  }
  if (!recording && !input) return null;
  if (input) {
    input.onError((message) => {
      // With a recording, losing the preview doesn't stop listening.
      if (!recording) onError(message);
    });
    input.start(onWords);
  }
  return {
    async stop() {
      const words = input ? await input.stop() : "";
      const audio = recording ? await recording.stop() : null;
      return { words, audio };
    },
  };
}
