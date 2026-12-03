import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { recordCount } from "~/features/count/application/record-count";
import { confirmDraft } from "~/features/count/application/confirm-draft";
import { regexTextParser } from "~/features/count/infrastructure/regex-text-parser";
import { aiTextParser } from "~/features/count/infrastructure/ai-text-parser";
import { createSpeechInput } from "~/features/count/infrastructure/speech-input";
import { get, save } from "~/features/count/infrastructure/draft-repository";
import { findByAlias, list } from "~/features/stock/infrastructure/stock-item-repository";
import { addMovementsAndConfirm, getByDraftId, latestMovementDates, onHand } from "~/features/stock/infrastructure/movement-repository";
import type { NewDraft, DraftLine, Movement } from "~/features/stock/domain/types";
import type { LineProblem } from "~/features/stock/domain/line-problems";

const parseServerFn = createServerFn({ method: "POST" })
  .validator((text: string) => text)
  .handler(async ({ data: text }) => {
    const items = await list();
    return recordCount(text, items, aiTextParser, regexTextParser, findByAlias, save);
  });

const saveLinesServerFn = createServerFn({ method: "POST" })
  .validator((draft: NewDraft) => draft)
  .handler(async ({ data: draft }) => {
    await save(draft);
    return draft;
  });

const confirmServerFn = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => confirmDraft(id, get, onHand, latestMovementDates, getByDraftId, addMovementsAndConfirm));

export const Route = createFileRoute("/count")({
  component: CountPage,
});

type Result = { kind: "movements"; movements: Movement[] } | { kind: "problems"; problems: LineProblem[] };

function isProblems(outcome: Movement[] | LineProblem[]): outcome is LineProblem[] {
  // An empty array is never actually a LineProblem[] here — confirmDraft only returns `problems`
  // when problems.length > 0 — but [].every(...) is vacuously true, so guard it explicitly.
  // (A count draft can't reach confirm with zero lines today, since Confirm is disabled whenever
  // draft.lines.length === 0, but this keeps the helper correct on its own terms, matching the
  // same fix in invoice.tsx.)
  if (outcome.length === 0) return false;
  return outcome.every((item) => typeof item === "string");
}

function CountPage() {
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<NewDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [micSupported, setMicSupported] = useState(true);

  async function handleParse() {
    setBusy(true);
    setResult(null);
    const next = await parseServerFn({ data: text });
    setDraft(next);
    setBusy(false);
  }

  async function updateLines(lines: DraftLine[]) {
    if (!draft) return;
    const next: NewDraft = { ...draft, lines };
    setDraft(next);
    await saveLinesServerFn({ data: next });
  }

  function handleRemove(index: number) {
    if (!draft) return;
    void updateLines(draft.lines.filter((_, i) => i !== index));
  }

  function handleQuantityChange(index: number, quantity: number) {
    if (!draft) return;
    void updateLines(draft.lines.map((line, i) => (i === index ? { ...line, quantity } : line)));
  }

  async function handleConfirm() {
    if (!draft) return;
    setBusy(true);
    const outcome = await confirmServerFn({ data: draft.id });
    // Interim (T-016 Task 3): a StaleWarning wrote nothing; the stale panel arrives in Task 5.
    if (!Array.isArray(outcome)) {
      setBusy(false);
      return;
    }
    setResult(isProblems(outcome) ? { kind: "problems", problems: outcome } : { kind: "movements", movements: outcome });
    setBusy(false);
  }

  function handleMic() {
    try {
      const speech = createSpeechInput();
      speech.onText((spokenText) => setText(spokenText));
      speech.start();
    } catch {
      setMicSupported(false);
    }
  }

  const hasPending = draft?.lines.some((line) => line.resolution === "pending") ?? false;

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Count stock</h1>

      <div className="flex gap-2">
        <input
          className="min-h-11 flex-1 rounded border border-gray-400 px-3"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="two cartons of oat milk"
          aria-label="Count text"
        />
        {micSupported && (
          <button
            type="button"
            className="min-h-11 min-w-11 rounded border border-gray-400"
            onClick={handleMic}
            aria-label="Speak the count"
          >
            🎤
          </button>
        )}
      </div>

      <button
        type="button"
        className="min-h-11 rounded bg-blue-700 px-4 font-medium text-white disabled:opacity-50"
        onClick={handleParse}
        disabled={busy || text.trim() === ""}
      >
        Parse
      </button>

      {draft && (
        <ul className="flex flex-col gap-2">
          {draft.lines.map((line, index) => (
            <li
              key={`${line.name}-${index}`}
              className="flex items-center gap-2 rounded border border-gray-300 p-2"
            >
              <div className="flex-1">
                <p className="font-medium">{line.name}</p>
                <p className="text-sm text-gray-600">
                  {line.resolution === "confirmed"
                    ? "Matched"
                    : "Not found — remove it, or match it another way, before you can confirm."}
                </p>
              </div>
              <input
                type="number"
                className="min-h-11 w-16 rounded border border-gray-400 px-2"
                value={line.quantity}
                onChange={(e) => handleQuantityChange(index, Number(e.target.value))}
                aria-label={`Quantity for ${line.name}`}
              />
              <button
                type="button"
                className="min-h-11 min-w-11 rounded border border-gray-400"
                onClick={() => handleRemove(index)}
                aria-label={`Remove ${line.name}`}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      {draft && (
        <button
          type="button"
          className="mt-auto min-h-11 rounded bg-green-700 px-4 font-medium text-white disabled:opacity-50"
          onClick={handleConfirm}
          disabled={busy || hasPending || draft.lines.length === 0}
        >
          Confirm
        </button>
      )}

      {result?.kind === "movements" && (
        <p className="text-green-800">{result.movements.length} line(s) written to the ledger.</p>
      )}
      {result?.kind === "problems" && (
        <p className="text-red-800">Can&apos;t confirm: {result.problems.join(", ")}</p>
      )}
    </main>
  );
}
