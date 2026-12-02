# Design: Voice input and text parser (T-012)

## Goal
Turn a spoken (or typed) sentence into item lines, and keep working when the AI is down (NFR-02).

## Requirements
FR-01 (speech becomes text), FR-02 (parse text into item lines, AI with regex fallback), NFR-02 (counting still works when the AI is down).

## Scope
- `ParsedLine` domain type and the `TextParser` port type (`src/features/count/domain/types.ts`).
- A regex parser (`parseTextRegex`) covering the shape the acceptance criteria actually gives: `<quantity> [a/an] <unit> of <item name>`, clauses joined by `" and "`. Quantity words: `zero`..`ten`, `a`/`an` = 1, `half` = 0.5 (DR-33), or a bare digit/decimal. Unit: the word right before `of`, with a trailing `s` stripped (`cartons` -> `carton`). A clause that doesn't match this shape is silently dropped — the regex parser is a fallback, not a full grammar.
- `TextParser` application-layer composition (`parseText(text, items, ai, regex)`, `src/features/count/application/parse-text.ts`): calls `ai`; on any rejection, calls `regex` instead. Pure orchestration — the two parsers are passed in, not imported, so this stays in the application layer (which may not import infrastructure) and is testable with fakes.
- Two infrastructure adapters implementing `TextParser`:
  - `regexTextParser` (`src/features/count/infrastructure/regex-text-parser.ts`): wraps `parseTextRegex`.
  - `aiTextParser` (`src/features/count/infrastructure/ai-text-parser.ts`): calls the Anthropic Messages API (`claude-haiku-4-5`, per AD-06) with `fetch`, keyed by `ANTHROPIC_API_KEY`. Throws if the key is missing or the call fails, which is exactly what makes the application-layer fallback trigger.
- `SpeechInput` (C-005, `src/features/count/infrastructure/speech-input.ts`): a thin wrapper around the browser's `SpeechRecognition` / `webkitSpeechRecognition`. Browser-only; no screen uses it yet (T-014 wires it into the count UI), so it is built but not exercised in a real browser this task — same reasoning as the regex parser's dropped clauses, this is a thin adapter around a Web API with nothing of its own to unit test.
- `.env.example` documents `ANTHROPIC_API_KEY` (Adam adds the line himself, same as `DATABASE_URL` in T-002 — the agent does not have file access this session).

## Out of scope
Actually calling the live Anthropic API in a test (no key available this session; `aiTextParser` is exercised only through fakes). Matching parsed names against real stock items (T-013). Wiring `parseText` or `SpeechInput` into an actual screen or TanStack Start server-function route (T-014). Any quantity phrasing beyond the shape above (e.g. bare counts with no unit, "quarter", numbers above ten) — the fallback only needs to be functional, not exhaustive.

## Contract changes
`C-001` (`TextParser`), `C-005` (`SpeechInput`), `S-001` (`parseText`) move from `proposed` to `implemented`. `ParsedLine` added to the Domain types table.

## Layers touched
- `src/features/count/domain/{types.ts, regex-parser.ts}` (new): pure, no imports besides `StockItem` from `stock/domain/types` (cross-feature domain imports are allowed by the layer rule).
- `src/features/count/application/parse-text.ts` (new): imports only `count/domain` types.
- `src/features/count/infrastructure/{regex-text-parser.ts, ai-text-parser.ts, speech-input.ts}` (new): infrastructure may import domain and application, so this is allowed.

## Tests
- Unit (`tests/unit/regex-parser.test.ts`): the FR-02 example sentence splits into two correct lines; a bare digit quantity ("3 bottles of milk"); `half` as 0.5 (DR-33); `a`/`an` as 1; a clause with no `of` is dropped, not thrown.
- Unit (`tests/unit/parse-text.test.ts`): a fake `ai` that resolves wins over `regex` (regex's fake is never called); a fake `ai` that rejects falls back to `regex`'s result, and `parseText` itself does not throw (NFR-02).
- Gate: `bun run lint && bun run typecheck && bun test && bun run build`.
