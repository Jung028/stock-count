# Plan: Voice input and text parser (T-012)

Branch: `feature/voice-parse` from `main`.

1. Add `ParsedLine` and the `TextParser` type to `src/features/count/domain/types.ts`.
2. Test first: write `tests/unit/regex-parser.test.ts` (FR-02 example, bare digit, `half`, `a`/`an`, a dropped unmatched clause). It fails (no `regex-parser.ts` yet).
3. Add `src/features/count/domain/regex-parser.ts`: `parseTextRegex(text: string): ParsedLine[]`, per the spec's clause shape and number-word map. Make the test pass.
4. Test first: write `tests/unit/parse-text.test.ts` (fake `ai` resolves and wins; fake `ai` rejects and `regex`'s result comes back, no throw). It fails (no `parse-text.ts` yet).
5. Add `src/features/count/application/parse-text.ts`: `parseText(text, items, ai, regex)` — `try { return await ai(text, items) } catch { return await regex(text, items) }`. Make the test pass.
6. Add `src/features/count/infrastructure/regex-text-parser.ts` (`regexTextParser: TextParser` wrapping `parseTextRegex`) and `src/features/count/infrastructure/ai-text-parser.ts` (`aiTextParser: TextParser` calling the Anthropic Messages API with `fetch`, model `claude-haiku-4-5`, key from `ANTHROPIC_API_KEY`).
7. Add `src/features/count/infrastructure/speech-input.ts`: `createSpeechInput(): SpeechInput` wrapping `SpeechRecognition`/`webkitSpeechRecognition`.
8. Tell Adam the exact `.env.example` line to add (`ANTHROPIC_API_KEY=`) — do not edit the file.
9. Update `docs/CONTRACTS.md` (C-001, C-005, S-001 to `implemented`; add `ParsedLine` to Domain types; change-log row), `docs/REQUIREMENTS.md` (FR-01, FR-02, NFR-02), `docs/TASKS.md`, `docs/PROGRESS.md`, `docs/AGENT-ACTIONS-LOG.md`.
10. Run `bun run lint`, `bun run typecheck`, `bun test`, `bun run build`. All green. Commit. Push. Open PR. Wait for merge before T-013.
