import { createServerFn } from "@tanstack/react-start";
import { toSydneyDateString } from "~/features/count/application/record-invoice";
import { readInvoicePhoto } from "~/features/count/infrastructure/ai-invoice-reader";
import { save } from "~/features/count/infrastructure/draft-repository";
import { deleteInvoice, invoiceAdds, invoiceFile, listInvoices, setInvoiceHeader } from "~/features/count/infrastructure/invoice-repository";
import { findByAlias, list } from "~/features/stock/infrastructure/stock-item-repository";
import { latestCountDates } from "~/features/stock/infrastructure/movement-repository";
import { findOrCreate } from "~/features/orders/infrastructure/supplier-repository";
import type { ParsedLine } from "~/features/count/domain/types";
import { confirmReviewed, type ReviewedLine } from "./internal/confirm-reviewed";

export interface InvoiceLineDraft {
  name: string;
  quantity: number;
  soldAs: string;
  price: number;
  /** What one stock unit is called (the item's unit, or chosen for a new item). */
  countsAs: string;
  /** Stock units in one "sold as". */
  perPack: number;
  stockItemId: number | null;
  matchedName: string | null;
  /** The line's name, saved as another name for the item it was linked to. */
  linkedFrom: string | null;
  /** True when this item was counted on or after the invoice date: adding it would count it twice. */
  alreadyCounted: boolean;
  addAnyway: boolean;
}

/** Matches invoice lines to stock: the item, its unit, and whether it was counted since the invoice date. */
async function matchInvoiceLines(date: string, lines: ParsedLine[]): Promise<InvoiceLineDraft[]> {
  const counts = await latestCountDates();
  const items = await list();
  const result: InvoiceLineDraft[] = [];
  for (const line of lines) {
    const found = await findByAlias(line.name);
    const item = found ? items.find((entry) => entry.id === found.id) : undefined;
    const countedAt = item ? counts.get(item.id) : undefined;
    result.push({
      name: line.name,
      quantity: line.quantity > 0 ? line.quantity : 1,
      soldAs: line.unit || item?.unit || "each",
      price: 0,
      countsAs: item?.unit ?? (line.unit || "each"),
      perPack: item?.packSize && line.unit && line.unit !== item.unit ? item.packSize : 1,
      stockItemId: item?.id ?? null,
      matchedName: item?.name ?? null,
      linkedFrom: null,
      alreadyCounted: countedAt !== undefined && date <= toSydneyDateString(countedAt),
      addAnyway: false,
    });
  }
  return result;
}

export const matchInvoiceServerFn = createServerFn({ method: "POST" })
  .validator((data: { date: string; lines: ParsedLine[] }) => data)
  .handler(({ data }) => matchInvoiceLines(data.date, data.lines));

type ReadOutcome = { kind: "read"; date: string; lines: InvoiceLineDraft[] } | { kind: "error"; message: string };

export const readInvoiceServerFn = createServerFn({ method: "POST" })
  .validator((data: { file: string; mimeType: string }) => data)
  .handler(async ({ data }): Promise<ReadOutcome> => {
    try {
      const base64 = data.file.slice(data.file.indexOf(",") + 1);
      const { date, lines } = await readInvoicePhoto(Buffer.from(base64, "base64"), data.mimeType);
      return { kind: "read", date, lines: await matchInvoiceLines(date, lines) };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { kind: "error", message: message.includes("ANTHROPIC_API_KEY") ? "Reading files needs the AI key, which this app does not have yet." : message };
    }
  });

export const confirmInvoiceServerFn = createServerFn({ method: "POST" })
  .validator((data: { draftId: string; supplierName: string; invoiceNo: string; date: string; file: string | null; lines: InvoiceLineDraft[]; force: boolean }) => data)
  .handler(async ({ data }) => {
    const kept = data.lines.filter((line) => line.name.trim() !== "" && !(line.alreadyCounted && !line.addAnyway));
    await save({ id: data.draftId, source: "invoice", date: data.date, lines: [] });
    const supplier = data.supplierName.trim() ? await findOrCreate(data.supplierName.trim()) : null;
    await setInvoiceHeader(data.draftId, { supplierName: supplier?.name ?? null, invoiceNo: data.invoiceNo.trim() || null, file: data.file });
    const reviewed: ReviewedLine[] = kept.map((line) => ({
      name: line.matchedName ?? line.name,
      quantity: line.quantity,
      cartonSize: line.perPack,
      stockItemId: line.stockItemId,
      linkedFrom: line.linkedFrom,
      action: "add",
      unit: line.countsAs,
    }));
    return confirmReviewed(data.draftId, "invoice", reviewed, data.force, kept.map((line) => ({ price: line.price, unit: line.soldAs })));
  });

export const invoicesServerFn = createServerFn({ method: "GET" }).handler(() => listInvoices());

export const invoiceFileServerFn = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(({ data }) => invoiceFile(data));

export const invoiceAddsServerFn = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(({ data }) => invoiceAdds(data));

export const deleteInvoiceServerFn = createServerFn({ method: "POST" })
  .validator((data: { id: string; takeOut: boolean }) => data)
  .handler(({ data }) => deleteInvoice(data.id, data.takeOut));
