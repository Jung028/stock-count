/** Records the microphone while listening, so the recording can be heard by Whisper on Stop. */
export interface Recording {
  /** Stops recording and gives the audio, or null when nothing was recorded. */
  stop(): Promise<Blob | null>;
}

/** Starts recording; null when this browser can't record (no permission, no microphone, or no MediaRecorder). */
export async function startRecording(): Promise<Recording | null> {
  if (typeof MediaRecorder === "undefined" || typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return null;
  let stream: MediaStream | null = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (stream.getAudioTracks().length === 0) throw new Error("No audio track");
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.start();
    const media = stream;
    return {
      stop: () =>
        new Promise((resolve) => {
          const done = () => {
            media.getTracks().forEach((track) => track.stop());
            resolve(chunks.length ? new Blob(chunks, { type: recorder.mimeType || chunks[0]!.type }) : null);
          };
          if (recorder.state === "inactive") return done();
          recorder.onstop = done;
          recorder.stop();
        }),
    };
  } catch {
    stream?.getTracks().forEach((track) => track.stop());
    return null;
  }
}
