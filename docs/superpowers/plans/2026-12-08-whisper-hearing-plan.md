# Whisper hearing: plan

> Executed inline. Spec: `docs/superpowers/specs/2026-12-08-voice-reading-design.md` § Addendum.

## Review Focus
1. Whisper isn't running (connection refused): fall back quickly, with no long wait.
2. Whisper returns only `[BLANK_AUDIO]` or nothing: fall back to the recognizer's words.
3. The recognizer errors while recording works: keep listening and drop only the preview.
4. No `getUserMedia` or `MediaRecorder` (or an empty stream, as in e2e): recognizer only, as today.
5. Many names: the hint is cut at 800 characters at a name boundary.

### Task 1: Transcriber
- `src/shared/infrastructure/transcriber.ts`:
  - `whisperHints(names) → string`;
  - `cleanTranscript(text)`;
  - `whisperTranscriber(url, fetchFn)` posts multipart (`file`, `response_format=json`, `language=en`, `prompt`) to `/inference`;
  - `transcriberFromEnv()`.
- Unit tests with a fake fetch.

### Task 2: Server and recording
- `hearServerFn({audio, mimeType})` in `src/server/voice.ts` returns `{ text: string | null }`, using the hint names from stock, other names, menu and catering names.
- `src/features/count/infrastructure/audio-recorder.ts`: `startRecording(): Promise<Recording | null>`, then `recording.stop(): Promise<Blob | null>`.
- `src/features/count/application/listen.ts`: a `Listener` combining the recorder and the recognizer, with `stop()` returning `{ words, audio }`.
- Count and menu screens: on Stop, hear first, then fall back to the words.
- Unit test for the listener.
- The e2e harness sets `WHISPER_URL=""`.
- Add `bun run whisper`.

### Task 3: Check
- Live: the dev app in the browser, with a real recording fed through Web Audio from the `say` test sentence, and whisper-server running.
- Gate, records, commit, push.
