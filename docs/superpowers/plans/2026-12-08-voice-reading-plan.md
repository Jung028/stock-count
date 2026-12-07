# Voice reading: plan

> Executed inline, no subagents. Spec: `docs/superpowers/specs/2026-12-08-voice-reading-design.md`.

## Review Focus
1. Claude returns a name that isn't a known item: the line is kept as a new item ("Needs you"), never dropped.
2. Claude fails (no key, network, refusal, invalid JSON): fall back to the rules parser.
3. The recognizer ends by itself mid-sentence: it restarts and the words already heard are kept.
4. Microphone refused: listening stops with a message, with no restart loop.
5. Stop pressed with nothing heard: nothing is sent and a hint is shown.

### Task 1: Listening that waits for Stop
- `speech-input.ts`: `createSpeechInput(ctor?)` with `start(onWords)`, `stop(): Promise<string>`, `onError(cb)`.
  - continuous and interim on;
  - joins all results;
  - restarts on `onend` while active;
  - stops for good on a `not-allowed` error.
- Unit test with a fake recognizer: interim then final; a browser end restarts and keeps the earlier text; stop resolves the full text; `not-allowed` doesn't restart.
- The e2e fake recognizer only ends on stop.

### Task 2: Claude readers
- Add `@anthropic-ai/sdk`.
- `src/shared/infrastructure/claude-json.ts`: `askClaudeForJson(prompt, schema)` uses `claude-opus-5-5`, effort `low`, `output_config.format` json_schema, and throws on refusal or a missing text block.
- Count: rewrite `aiTextParser` (prompt with names, units and other names; `heard`; cached with `withSavedReading("voice-count", …)`). `ParsedLine.heard?`, and `HeardLine.heard`.
- Menu: `src/features/menu/infrastructure/ai-menu-reader.ts` `readMenuText(text, stockNames, menuNames, ask?)`, then `readMenuTextServerFn(text)` falling back to `parseMenuText`.
- Unit tests:
  - the prompt contains the names;
  - the output is validated (lines with a bad quantity or measure are dropped);
  - a thrown ask falls back.

### Task 3: Screens
- Count listen stage: Record/Stop, the live words, and `heard "…"` when the name differs.
- Menu Say it: Record/Stop and the live words, then the AI reader. Paste text uses the AI reader too.
- E2E:
  - P-02: Record, then Stop;
  - P-07b: Menu › Import › Say it with fake speech (rules fallback in e2e).
- Live check in the dev app with real Claude, using injected speech text.
- Gate, records, commit.
