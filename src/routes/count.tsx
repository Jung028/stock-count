import { Link, createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { recordCount } from "~/features/count/application/record-count";
import { confirmDraft } from "~/features/count/application/confirm-draft";
import { regexTextParser } from "~/features/count/infrastructure/regex-text-parser";
import { aiTextParser } from "~/features/count/infrastructure/ai-text-parser";
import { createSpeechInput } from "~/features/count/infrastructure/speech-input";
import { get, save } from "~/features/count/infrastructure/draft-repository";
import { findByAlias, list } from "~/features/stock/infrastructure/stock-item-repository";
import { addMovementsAndConfirm, getByDraftId, latestMovementDates, onHand } from "~/features/stock/infrastructure/movement-repository";
import type { NewDraft, DraftLine, Movement, OnHand } from "~/features/stock/domain/types";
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
  .validator((data: { id: string; force?: boolean }) => data)
  .handler(async ({ data }) =>
    confirmDraft(data.id, get, onHand, latestMovementDates, getByDraftId, addMovementsAndConfirm, { force: data.force }),
  );

export const Route = createFileRoute("/count")({
  component: CountPage,
});

type Result =
  | { kind: "movements"; movements: Movement[] }
  | { kind: "problems"; problems: LineProblem[] }
  | { kind: "stale"; onHand: OnHand[] };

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
  const confirmingRef = useRef(false);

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

  async function handleConfirm(force = false) {
    if (!draft || confirmingRef.current) return;
    confirmingRef.current = true;
    setBusy(true);
    try {
      const outcome = await confirmServerFn({ data: { id: draft.id, force } });
      if (!Array.isArray(outcome)) {
        setResult({ kind: "stale", onHand: outcome.onHand });
      } else if (isProblems(outcome)) {
        setResult({ kind: "problems", problems: outcome });
      } else {
        setResult({ kind: "movements", movements: outcome });
        setDraft(null);
      }
    } finally {
      confirmingRef.current = false;
      setBusy(false);
    }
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
  const confirmedCount = draft?.lines.filter((line) => line.resolution === "confirmed").length ?? 0;
  const pendingCount = draft?.lines.filter((line) => line.resolution === "pending").length ?? 0;
  const confirmLabel = `Confirm ${confirmedCount} line${confirmedCount === 1 ? "" : "s"}${
    pendingCount > 0 ? ` (${pendingCount} still to check)` : ""
  }`;

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="text-eyebrow font-bold uppercase tracking-wide text-link">COUNT STOCK</p>
          <h1 className="text-title font-extrabold text-ink">Count stock</h1>
          <p className="text-sub text-muted">Say or type what you counted. Nothing changes until you confirm.</p>
        </div>
        <Link
          to="/"
          aria-label="Close"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-edge text-ink"
        >
          ✕
        </Link>
      </header>

      <div className="flex gap-2 rounded-2xl bg-soft p-3">
        <input
          className="h-12 flex-1 rounded-xl border border-edge bg-white px-3"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="two cartons of oat milk"
          aria-label="Count text"
        />
        {micSupported && (
          <button
            type="button"
            className="h-11 w-11 shrink-0 rounded-full border border-edge bg-white"
            onClick={handleMic}
            aria-label="Speak the count"
          >
            🎤
          </button>
        )}
      </div>

      {!draft && (
        <button
          type="button"
          className="h-14 rounded-full bg-ink px-4 font-medium text-white disabled:opacity-50"
          onClick={handleParse}
          disabled={busy || text.trim() === ""}
        >
          Parse
        </button>
      )}

      {draft && (
        <ul className="flex flex-col gap-4">
          {draft.lines.map((line, index) => (
            <li
              key={`${line.name}-${index}`}
              className="flex flex-col gap-3 rounded-2xl border border-line p-3"
            >
              <div className="flex items-center gap-2">
                <p className="flex-1 text-[17px] font-bold text-ink">{line.name}</p>
                <span
                  className={
                    line.resolution === "confirmed"
                      ? "rounded-full bg-ok-bg px-3 py-1 text-eyebrow font-bold uppercase text-ok-text"
                      : "rounded-full bg-warn-bg px-3 py-1 text-eyebrow font-bold uppercase text-warn-text"
                  }
                >
                  {line.resolution === "confirmed" ? "Sure" : "Not found"}
                </span>
                <button
                  type="button"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-edge text-ink"
                  onClick={() => handleRemove(index)}
                  aria-label={`Remove ${line.name}`}
                >
                  ✕
                </button>
              </div>
              {line.resolution !== "confirmed" && (
                <p className="text-hint text-muted">Not found — remove it, or try again.</p>
              )}
              <input
                type="number"
                className="h-12 w-16 rounded-xl border border-edge px-2"
                value={line.quantity}
                onChange={(e) => handleQuantityChange(index, Number(e.target.value))}
                aria-label={`Quantity for ${line.name}`}
              />
            </li>
          ))}
        </ul>
      )}

      {draft && result?.kind === "stale" && (
        <div className="flex flex-col gap-3 rounded-2xl border-2 border-warn-text p-4">
          <p className="text-sub font-bold text-warn-text">Stock changed since this count started:</p>
          <ul className="flex flex-col gap-1 text-hint text-warn-text">
            {result.onHand.map((row) => {
              const line = draft.lines.find((l) => l.stockItemId === row.itemId);
              return (
                <li key={row.itemId}>
                  {line?.name ?? `Item ${row.itemId}`}: now {row.qty} on hand
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            className="mt-auto h-11 rounded-full border border-warn-text px-4 font-medium text-warn-text disabled:opacity-50"
            onClick={() => handleConfirm(true)}
            disabled={busy}
          >
            Confirm anyway
          </button>
        </div>
      )}

      {draft && result?.kind !== "stale" && (
        <button
          type="button"
          className="mt-auto h-14 rounded-full bg-ink px-4 font-medium text-white disabled:opacity-50"
          onClick={() => handleConfirm()}
          disabled={busy || hasPending || draft.lines.length === 0}
        >
          {confirmLabel}
        </button>
      )}

      {result?.kind === "movements" && (
        <div className="rounded-2xl bg-ok-bg p-3">
          <p className="text-sub font-bold text-ok-text">{result.movements.length} line(s) written to the ledger.</p>
        </div>
      )}
      {result?.kind === "problems" && (
        <div className="rounded-2xl border-2 border-warn-text p-4">
          <p className="text-sub text-warn-text">Can&apos;t confirm: {result.problems.join(", ")}</p>
        </div>
      )}
    </main>
  );
}
