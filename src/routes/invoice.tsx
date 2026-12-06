import { Link, createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useRef, useState, type ChangeEvent } from "react";
import { recordInvoice, toSydneyDateString } from "~/features/count/application/record-invoice";
import { confirmDraft } from "~/features/count/application/confirm-draft";
import { readInvoicePhoto } from "~/features/count/infrastructure/ai-invoice-reader";
import { get, save } from "~/features/count/infrastructure/draft-repository";
import { findByAlias } from "~/features/stock/infrastructure/stock-item-repository";
import {
  addMovementsAndConfirm,
  getByDraftId,
  latestCountDates,
  latestMovementDates,
  onHand,
} from "~/features/stock/infrastructure/movement-repository";
import type { ParsedLine } from "~/features/count/domain/types";
import type { NewDraft, DraftLine, Movement, OnHand } from "~/features/stock/domain/types";
import type { LineProblem } from "~/features/stock/domain/line-problems";

const checkInvoiceServerFn = createServerFn({ method: "POST" })
  .validator((data: { date: string; lines: ParsedLine[] }) => data)
  .handler(async ({ data }) => {
    const countDates = await latestCountDates();
    return recordInvoice(data.date, data.lines, findByAlias, countDates, save);
  });

type UploadOutcome = { kind: "draft"; draft: NewDraft } | { kind: "error"; message: string };

const uploadInvoiceServerFn = createServerFn({ method: "POST" })
  .validator((data: { image: string; mimeType: string }) => data)
  .handler(async ({ data }): Promise<UploadOutcome> => {
    try {
      const bytes = Buffer.from(data.image, "base64");
      const { date, lines } = await readInvoicePhoto(bytes, data.mimeType);
      const countDates = await latestCountDates();
      const draft = await recordInvoice(date, lines, findByAlias, countDates, save);
      return { kind: "draft", draft };
    } catch (err) {
      return { kind: "error", message: err instanceof Error ? err.message : String(err) };
    }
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

export const Route = createFileRoute("/invoice")({
  component: InvoicePage,
});

type Result =
  | { kind: "movements"; movements: Movement[] }
  | { kind: "problems"; problems: LineProblem[] }
  | { kind: "stale"; onHand: OnHand[] };

export function isProblems(outcome: Movement[] | LineProblem[]): outcome is LineProblem[] {
  // An empty array is never actually a LineProblem[] here — confirmDraft only returns `problems`
  // when problems.length > 0 (an all-skipped invoice draft confirms with zero movements, which is
  // success, not a problem) — but [].every(...) is vacuously true, so guard it explicitly.
  if (outcome.length === 0) return false;
  return outcome.every((item) => typeof item === "string");
}

function todayIso(): string {
  return toSydneyDateString(new Date());
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function InvoicePage() {
  const [date, setDate] = useState(todayIso());
  const [rows, setRows] = useState<ParsedLine[]>([{ name: "", quantity: 1, unit: "" }]);
  const [draft, setDraft] = useState<NewDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const confirmingRef = useRef(false);

  function updateRow(index: number, patch: Partial<ParsedLine>) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function addRow() {
    setRows((current) => [...current, { name: "", quantity: 1, unit: "" }]);
  }

  function removeRow(index: number) {
    setRows((current) => current.filter((_, i) => i !== index));
  }

  async function handleCheck() {
    setBusy(true);
    setResult(null);
    setUploadError(null);
    const lines = rows.filter((row) => row.name.trim() !== "");
    const next = await checkInvoiceServerFn({ data: { date, lines } });
    setDraft(next);
    setBusy(false);
  }

  async function handleUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setResult(null);
    setUploadError(null);
    const buffer = await file.arrayBuffer();
    const image = toBase64(new Uint8Array(buffer));
    const outcome = await uploadInvoiceServerFn({ data: { image, mimeType: file.type || "image/jpeg" } });
    if (outcome.kind === "error") {
      setUploadError(outcome.message);
    } else {
      setDraft(outcome.draft);
    }
    setBusy(false);
    e.target.value = "";
  }

  async function updateLines(lines: DraftLine[]) {
    if (!draft) return;
    const next: NewDraft = { ...draft, lines };
    setDraft(next);
    await saveLinesServerFn({ data: next });
  }

  function handleRemoveLine(index: number) {
    if (!draft) return;
    void updateLines(draft.lines.filter((_, i) => i !== index));
  }

  function handleQuantityChange(index: number, quantity: number) {
    if (!draft) return;
    void updateLines(draft.lines.map((line, i) => (i === index ? { ...line, quantity } : line)));
  }

  function handleAddAnyway(index: number) {
    if (!draft) return;
    void updateLines(draft.lines.map((line, i) => (i === index ? { ...line, skipped: false } : line)));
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
        // Confirm succeeded: drop the draft so the line list and Confirm button disappear.
        // Otherwise a second tap would re-run confirmDraft on the same (already-confirmed)
        // draft id and add the invoice's units to stock again (movements is add-only).
        setResult({ kind: "movements", movements: outcome });
        setDraft(null);
      }
    } finally {
      confirmingRef.current = false;
      setBusy(false);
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
          <p className="text-eyebrow font-bold uppercase tracking-wide text-link">ADD INVOICE</p>
          <h1 className="text-title font-extrabold text-ink">Add invoice</h1>
          <p className="text-sub text-muted">Add what arrived. Nothing changes until you confirm.</p>
        </div>
        <Link
          to="/"
          aria-label="Close"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-edge text-ink"
        >
          ✕
        </Link>
      </header>

      <section className="flex flex-col gap-3 rounded-2xl border border-line p-3">
        <p className="text-label font-bold text-muted">Enter manually</p>
        <label className="flex flex-col gap-1">
          <span className="text-label font-bold text-muted">Invoice date</span>
          <input
            type="date"
            className="h-12 rounded-xl border border-edge px-3"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-label="Invoice date"
          />
        </label>

        <ul className="flex flex-col gap-2">
          {rows.map((row, index) => (
            <li key={index} className="flex items-center gap-2">
              <input
                className="h-12 flex-1 rounded-xl border border-edge px-2"
                placeholder="Item name"
                value={row.name}
                onChange={(e) => updateRow(index, { name: e.target.value })}
                aria-label={`Row ${index + 1} item name`}
              />
              <input
                type="number"
                className="h-12 w-16 rounded-xl border border-edge px-2"
                value={row.quantity}
                onChange={(e) => updateRow(index, { quantity: Number(e.target.value) })}
                aria-label={`Row ${index + 1} quantity`}
              />
              <input
                className="h-12 w-20 rounded-xl border border-edge px-2"
                placeholder="unit"
                value={row.unit}
                onChange={(e) => updateRow(index, { unit: e.target.value })}
                aria-label={`Row ${index + 1} unit`}
              />
              <button
                type="button"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-edge text-ink"
                onClick={() => removeRow(index)}
                aria-label={`Remove row ${index + 1}`}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>

        <div className="flex gap-2">
          <button
            type="button"
            className="h-11 flex-1 rounded-full border border-edge font-medium text-ink"
            onClick={addRow}
          >
            Add row
          </button>
          <button
            type="button"
            className="h-11 flex-1 rounded-full border border-edge font-medium text-ink disabled:opacity-50"
            onClick={handleCheck}
            disabled={busy || rows.every((row) => row.name.trim() === "")}
          >
            Check
          </button>
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-line p-3">
        <p className="text-label font-bold text-muted">Or upload a photo</p>
        <label
          htmlFor="invoice-photo"
          className="flex h-11 cursor-pointer items-center justify-center rounded-full border border-edge px-4 font-medium text-ink"
        >
          Upload a photo
        </label>
        <input
          id="invoice-photo"
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={handleUpload}
          aria-label="Upload invoice photo"
        />
        {uploadError && (
          <div className="rounded-2xl border-2 border-bad-text bg-bad-bg p-3">
            <p className="text-hint text-bad-text">
              Could not read the photo: {uploadError}. Use &quot;Enter manually&quot; above instead.
            </p>
          </div>
        )}
      </section>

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
                  {line.resolution === "confirmed" ? "Matched" : "Not found"}
                </span>
                <button
                  type="button"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-edge text-ink"
                  onClick={() => handleRemoveLine(index)}
                  aria-label={`Remove ${line.name}`}
                >
                  ✕
                </button>
              </div>
              {line.resolution !== "confirmed" && (
                <p className="text-hint text-muted">Not found — remove it.</p>
              )}
              <input
                type="number"
                className="h-12 w-16 rounded-xl border border-edge px-2"
                value={line.quantity}
                onChange={(e) => handleQuantityChange(index, Number(e.target.value))}
                aria-label={`Quantity for ${line.name}`}
              />
              {line.skipped && (
                <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-warn-text bg-warn-bg p-3">
                  <p className="text-hint text-warn-text">Already counted — skipped, not added to stock.</p>
                  <button
                    type="button"
                    className="h-11 rounded-full border border-warn-text px-3 font-medium text-warn-text"
                    onClick={() => handleAddAnyway(index)}
                  >
                    Add anyway
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {draft && result?.kind === "stale" && (
        <div className="flex flex-col gap-3 rounded-2xl border-2 border-warn-text p-4">
          <p className="text-sub font-bold text-warn-text">Stock changed since this invoice was checked:</p>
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
