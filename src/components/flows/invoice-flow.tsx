import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Dialog } from "~/components/ui/dialog";
import { Icon } from "~/components/ui/icons";
import { Field, inputClass, Pill, type PillTone } from "~/components/ui/controls";
import { useToast } from "~/components/ui/toast";
import { mainActionSmall, outlinedAction, outlinedActionSmall } from "~/components/ui-classes";
import { confirmInvoiceServerFn, matchInvoiceServerFn, readInvoiceServerFn, type InvoiceLineDraft } from "~/server/invoice";
import { stockRowsServerFn, type StockRow } from "~/server/stock";
import { suppliersServerFn } from "~/server/orders";
import { invoiceTotal } from "~/features/count/domain/invoice-total";
import { Alert, DropZone, PhotoButton, ReadingBar, TextButton } from "./parts";
import { LinkPicker } from "./link-picker";
import { readAsDataUrl } from "./photo";
import { findItem } from "./count-flow";
import type { FlowProps } from "./flow-host";

const UNITS = ["pack", "sleeve", "bottle", "can", "tin", "box", "bag", "carton", "case", "tray", "each"];

interface Line extends InvoiceLineDraft {
  key: number;
  tone: PillTone;
  label: string;
  note: string;
  edited: boolean;
  manual: boolean;
}

/** The prototype's test invoice: three lines sold in cartons and boxes of ten. */
const SAMPLE = {
  supplier: "Asia Pantry",
  number: "INV-0457",
  date: "2026-11-29",
  lines: [
    { code: "CNDMLK-10T", price: 45, countsAs: "tin", soldAs: "carton", perPack: 10, hint: "Condensed milk", note: "Found “CNDMLK-10T”. Sold in cartons of 10 tins." },
    { code: "CRNMLK-10T", price: 52, countsAs: "tin", soldAs: "carton", perPack: 10, hint: "Carnation milk", note: "Found “CRNMLK-10T”. Sold in cartons of 10 tins." },
    { code: "KOPI-PK", price: 68, countsAs: "pack", soldAs: "box", perPack: 10, hint: "Kopi powder", note: "Found “KOPI-PK”. Sold in boxes of 10 packs." },
  ],
};

const SAMPLE_IMAGE =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="260" viewBox="0 0 300 260"><rect width="300" height="260" fill="#E3EBF1"/><rect x="10" y="8" width="280" height="246" rx="4" fill="#fff"/><rect x="24" y="24" width="90" height="12" rx="3" fill="#0A0A0A"/><rect x="24" y="44" width="120" height="7" rx="3" fill="#8FD0F5"/><rect x="200" y="24" width="72" height="9" rx="3" fill="#C8D6E1"/>${[0, 1, 2, 3, 4, 5]
      .map((i) => `<rect x="24" y="${92 + i * 22}" width="${150 + ((i * 37) % 70)}" height="7" rx="3" fill="#C8D6E1"/><rect x="226" y="${92 + i * 22}" width="46" height="7" rx="3" fill="#C8D6E1"/>`)
      .join("")}<rect x="200" y="232" width="72" height="10" rx="3" fill="#0A0A0A"/></svg>`,
  );

let nextKey = 1;

function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney" }).format(new Date());
}

function plural(count: number, unit: string): string {
  return count === 1 || unit === "each" ? unit : `${unit}s`;
}

function toLine(draft: InvoiceLineDraft, note: string, manual = false): Line {
  return {
    ...draft,
    key: nextKey++,
    tone: draft.stockItemId !== null ? "ok" : "warn",
    label: draft.stockItemId !== null ? (draft.linkedFrom ? "Linked" : "Matched") : manual ? "Added" : "New item",
    note,
    edited: false,
    manual,
  };
}

function blankLine(): Line {
  return toLine({ name: "", quantity: 1, soldAs: "each", price: 0, countsAs: "each", perPack: 1, stockItemId: null, matchedName: null, linkedFrom: null, alreadyCounted: false, addAnyway: false }, "", true);
}

export default function InvoiceFlow({ request, onClose, onDone }: FlowProps) {
  const manualStart = request.key === "invoice-manual";
  const [step, setStep] = useState<"pick" | "reading" | "check">(manualStart ? "check" : "pick");
  const [viewing, setViewing] = useState(false);
  const [fileName, setFileName] = useState(manualStart ? "Manual entry" : "");
  const [file, setFile] = useState<{ url: string; type: "image" | "pdf" } | null>(null);
  const [supplier, setSupplier] = useState("");
  const [number, setNumber] = useState("");
  const [date, setDate] = useState(today());
  const [lines, setLines] = useState<Line[]>(() => (manualStart ? [blankLine()] : []));
  const [manual, setManual] = useState(manualStart);
  const [stock, setStock] = useState<StockRow[]>([]);
  const [suppliers, setSuppliers] = useState<string[]>([]);
  const [linking, setLinking] = useState<number | null>(null);
  const [newUnit, setNewUnit] = useState<{ index: number; field: "soldAs" | "countsAs"; text: string } | null>(null);
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draftId] = useState(() => crypto.randomUUID());
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    stockRowsServerFn().then(setStock, () => setStock([]));
    suppliersServerFn().then((list) => setSuppliers(list.map((entry) => entry.name)), () => setSuppliers([]));
  }, []);

  const units = [...new Set([...UNITS, ...stock.map((item) => item.unit)])];

  async function readFile(picked: File) {
    const url = await readAsDataUrl(picked);
    const type = picked.type === "application/pdf" ? "pdf" : "image";
    setFileName(picked.name);
    setFile({ url, type });
    setManual(false);
    setStep("reading");
    const outcome = await readInvoiceServerFn({ data: { file: url, mimeType: picked.type || "image/jpeg" } });
    if (outcome.kind === "error") {
      toast(`Could not read it: ${outcome.message} Enter the lines yourself.`);
      setLines([blankLine()]);
      setManual(true);
    } else {
      setDate(outcome.date || today());
      setLines(outcome.lines.length ? outcome.lines.map((line) => toLine(line, `AI read “${line.name}” from the invoice.`)) : [blankLine()]);
    }
    setStep("check");
  }

  async function loadSample() {
    setFileName("sample-invoice.jpg");
    setFile({ url: SAMPLE_IMAGE, type: "image" });
    setManual(false);
    setStep("reading");
    const drafts = await matchInvoiceServerFn({ data: { date: SAMPLE.date, lines: SAMPLE.lines.map((line) => ({ name: line.code, quantity: 1, unit: line.soldAs })) } });
    await new Promise((resolve) => setTimeout(resolve, 1500));
    setSupplier(SAMPLE.supplier);
    setNumber(SAMPLE.number);
    setDate(SAMPLE.date);
    setLines(
      SAMPLE.lines.map((sample, index) => {
        const draft = drafts[index]!;
        // The prototype's AI already knows what each code is; link it when that item is in stock.
        const target = draft.stockItemId === null ? findItem(stock, sample.hint) : null;
        return toLine(
          {
            ...draft,
            price: sample.price,
            soldAs: sample.soldAs,
            countsAs: target?.unit ?? draft.countsAs ?? sample.countsAs,
            perPack: sample.perPack,
            stockItemId: draft.stockItemId ?? target?.id ?? null,
            matchedName: draft.matchedName ?? target?.name ?? sample.hint,
            linkedFrom: target ? sample.code : null,
          },
          sample.note,
        );
      }),
    );
    setStep("check");
  }

  function update(index: number, patch: Partial<Line>) {
    setLines((before) => before.map((line, at) => (at === index ? { ...line, ...patch, edited: true } : line)));
  }

  function rename(index: number, name: string) {
    const item = findItem(stock, name);
    update(index, {
      name,
      stockItemId: item?.id ?? null,
      matchedName: item?.name ?? null,
      linkedFrom: null,
      countsAs: item?.unit ?? lines[index]!.countsAs,
      tone: item ? "ok" : "warn",
      label: item ? "Matched" : lines[index]!.manual ? "Added" : "New item",
    });
  }

  function link(index: number, item: StockRow) {
    const line = lines[index]!;
    update(index, { stockItemId: item.id, matchedName: item.name, linkedFrom: line.name.trim() || null, countsAs: item.unit, tone: "ok", label: "Linked" });
    setLinking(null);
    toast(`Linked “${line.name}” to ${item.name}. Saved when you confirm. Tap Undo link to undo.`);
  }

  async function confirm(force: boolean) {
    const kept = lines.filter((line) => line.name.trim() !== "");
    if (kept.length === 0) {
      toast("Add at least one line.");
      return;
    }
    setBusy(true);
    try {
      const outcome = await confirmInvoiceServerFn({ data: { draftId, supplierName: supplier, invoiceNo: number, date, file: file?.url ?? null, lines: kept, force } });
      if (outcome.kind === "stale") {
        setStale(true);
        return;
      }
      if (outcome.kind === "problems") {
        toast("Some lines still need you.");
        return;
      }
      toast("Invoice saved");
      await onDone();
      await navigate({ to: "/more", search: { sub: "invoices" } });
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  if (step === "pick") {
    return (
      <Dialog title="Upload invoice" subtitle="Photo or PDF from your supplier. We read it for you." onClose={onClose} footer={<button type="button" className={outlinedAction} onClick={onClose}>Cancel</button>}>
        <DropZone title="Drop a file here" hint="JPG, PNG or PDF" accept="image/*,application/pdf" onFile={readFile} />
        <div className="flex flex-wrap justify-between gap-2.5">
          <PhotoButton className={outlinedAction} onFile={readFile}>
            <Icon name="video" size={16} />
            Take photo
          </PhotoButton>
          <button type="button" className={outlinedAction} onClick={() => { setLines([blankLine()]); setManual(true); setFileName("Manual entry"); setStep("check"); }}>
            <Icon name="edit" size={16} />
            Enter manually
          </button>
        </div>
        <button type="button" className={`${outlinedActionSmall} self-start`} onClick={loadSample}>Load test invoice (temporary)</button>
      </Dialog>
    );
  }

  if (step === "reading") {
    return (
      <Dialog title="Reading invoice…" subtitle={fileName} onClose={onClose}>
        <div className="flex items-center gap-4">
          {file?.type === "image" ? (
            <img src={file.url} alt="" className="h-24 w-24 rounded-xl border border-line object-cover" />
          ) : (
            <span className="grid h-24 w-24 place-items-center rounded-xl bg-sky-soft"><Icon name="file" size={32} /></span>
          )}
          <div className="flex flex-1 flex-col gap-2.5">
            <b>Finding supplier, date and items</b>
            <ReadingBar />
          </div>
        </div>
      </Dialog>
    );
  }

  if (viewing && file) {
    return (
      <Dialog title="Invoice" subtitle={fileName} onClose={() => setViewing(false)} wide>
        {file.type === "pdf" ? (
          <iframe src={file.url} title="Invoice PDF" className="h-[68vh] w-full rounded-xl border border-line" />
        ) : (
          <img src={file.url} alt="Invoice" className="max-h-[70vh] w-full rounded-xl border border-line bg-white object-contain" />
        )}
      </Dialog>
    );
  }

  const total = invoiceTotal(lines);
  const supplierOptions = [...new Set([...suppliers, supplier].filter(Boolean))];

  return (
    <>
      <Dialog title="Check invoice" subtitle="Fix anything that looks wrong. Nothing is saved until you confirm." onClose={onClose}>
        <div className="flex items-start gap-3.5">
          {file ? (
            <button type="button" onClick={() => setViewing(true)} aria-label="View full invoice" className="relative shrink-0 cursor-zoom-in">
              {file.type === "pdf" ? (
                <span className="grid h-[92px] w-[92px] place-items-center rounded-xl bg-sky-soft"><Icon name="file" size={32} /></span>
              ) : (
                <img src={file.url} alt="" className="block h-[92px] w-[92px] rounded-xl border border-line object-cover" />
              )}
              <span className="absolute bottom-1.5 left-1.5 rounded-full bg-sky px-2 py-0.5 text-[11px] font-bold text-ink">View</span>
            </button>
          ) : (
            <span className="grid h-[92px] w-[92px] shrink-0 place-items-center rounded-xl bg-sky-soft"><Icon name="file" size={32} /></span>
          )}
          <div className="grid min-w-0 flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Field label="Supplier">
              <input className={inputClass} list="invoice-suppliers" value={supplier} placeholder="Supplier name" onChange={(event) => setSupplier(event.target.value)} />
              <datalist id="invoice-suppliers">{supplierOptions.map((name) => <option key={name} value={name} />)}</datalist>
            </Field>
            <Field label="Invoice no.">
              <input className={inputClass} value={number} placeholder="Optional" onChange={(event) => setNumber(event.target.value)} />
            </Field>
            <Field label="Date">
              <input className={inputClass} type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </Field>
            <Field label="Total">
              <input className={`${inputClass} font-bold`} readOnly aria-label="Total" value={`$${total.toFixed(2)}`} />
            </Field>
          </div>
        </div>
        <div className="flex flex-col overflow-hidden rounded-2xl border border-line">
          {lines.map((line, index) => {
            const units_ = line.quantity * (line.soldAs !== line.countsAs ? line.perPack || 1 : 1);
            const packaged = line.soldAs !== line.countsAs && line.soldAs !== "each";
            return (
              <div key={line.key} className="flex flex-col gap-2.5 border-b border-line px-4 py-3.5 last:border-b-0" data-invoice-line>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    className="h-10 min-w-[160px] flex-1 rounded-xl border border-edge px-3 font-bold"
                    value={line.name}
                    placeholder="Item name"
                    aria-label="Item name"
                    onChange={(event) => rename(index, event.target.value)}
                  />
                  <input
                    className="h-10 w-[70px] rounded-xl border border-edge text-center"
                    type="number"
                    min={1}
                    inputMode="numeric"
                    aria-label="Quantity"
                    value={line.quantity}
                    onChange={(event) => update(index, { quantity: Math.max(0, Number(event.target.value) || 0) })}
                  />
                  <select
                    className="h-10 rounded-xl border border-edge bg-white px-2"
                    aria-label="Sold as"
                    value={line.soldAs}
                    onChange={(event) => (event.target.value === "__new" ? setNewUnit({ index, field: "soldAs", text: "" }) : update(index, { soldAs: event.target.value }))}
                  >
                    {[...new Set([...units, line.soldAs])].map((unit) => <option key={unit}>{unit}</option>)}
                    <option value="__new">+ Create new unit…</option>
                  </select>
                  <span className="text-muted">× $</span>
                  <input
                    className="h-10 w-[86px] rounded-xl border border-edge px-2 text-right"
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    aria-label="Price each"
                    value={line.price}
                    onChange={(event) => update(index, { price: Math.max(0, Number(event.target.value) || 0) })}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <b>${(line.quantity * line.price).toFixed(2)}</b>
                  <Pill tone={line.tone}>{line.label}</Pill>
                  {line.name.trim() !== "" && line.stockItemId === null && (
                    <button type="button" className={outlinedActionSmall} onClick={() => setLinking(index)}>
                      <Icon name="link" size={14} />
                      Link to existing item
                    </button>
                  )}
                  {line.linkedFrom !== null && line.stockItemId !== null && (
                    <button type="button" className={outlinedActionSmall} onClick={() => update(index, { stockItemId: null, matchedName: null, linkedFrom: null, tone: "warn", label: "New item" })}>
                      Undo link
                    </button>
                  )}
                </div>
                {line.matchedName && line.matchedName.toLowerCase() !== line.name.trim().toLowerCase() && (
                  <div className="text-hint text-muted">
                    Same item as <b className="text-link">{line.matchedName}</b>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="flex items-center gap-2">
                    <span className="text-muted">Counts as</span>
                    <select
                      className="h-10 rounded-xl border border-edge bg-white px-2"
                      aria-label={`Unit for ${line.name}`}
                      value={line.countsAs}
                      onChange={(event) => (event.target.value === "__new" ? setNewUnit({ index, field: "countsAs", text: "" }) : update(index, { countsAs: event.target.value }))}
                    >
                      {[...new Set([...units, line.countsAs])].map((unit) => <option key={unit}>{unit}</option>)}
                      <option value="__new">+ Create new unit…</option>
                    </select>
                  </label>
                  {packaged && (
                    <label className="flex items-center gap-2">
                      <span className="text-muted">How many {plural(2, line.countsAs)} in one {line.soldAs}?</span>
                      <input
                        className="h-10 w-[70px] rounded-xl border border-edge text-center font-bold"
                        type="number"
                        min={1}
                        inputMode="numeric"
                        aria-label={`${plural(2, line.countsAs)} in one ${line.soldAs} of ${line.name}`}
                        value={line.perPack}
                        onChange={(event) => update(index, { perPack: Math.max(1, Number(event.target.value) || 1) })}
                      />
                    </label>
                  )}
                  <b>= {packaged ? units_ : line.quantity} {plural(packaged ? units_ : line.quantity, line.countsAs)}</b>
                </div>
                {newUnit?.index === index && (
                  <div className="flex gap-2">
                    <input className="h-10 min-w-0 flex-1 rounded-xl border border-edge px-3" placeholder="New unit, e.g. sleeve" value={newUnit.text} autoFocus onChange={(event) => setNewUnit({ ...newUnit, text: event.target.value })} />
                    <button type="button" className={mainActionSmall} onClick={() => { if (newUnit.text.trim()) update(index, { [newUnit.field]: newUnit.text.trim().toLowerCase() }); setNewUnit(null); }}>Add</button>
                    <button type="button" className={outlinedActionSmall} onClick={() => setNewUnit(null)}>Cancel</button>
                  </div>
                )}
                <div className="flex items-start gap-1.5 text-[12px] text-link">
                  <Icon name="spark" size={14} />
                  <span>{line.manual ? "Added by you. Choose what it counts as." : line.edited ? "You edited this line." : `${line.note} Check it.`}</span>
                </div>
                {line.alreadyCounted && (
                  <Alert>
                    You counted {line.matchedName} on or after this invoice's date, so this delivery is probably already in that count.
                    <label className="mt-2 flex items-center gap-2 font-semibold">
                      <input type="checkbox" checked={line.addAnyway} onChange={(event) => update(index, { addAnyway: event.target.checked })} />
                      Add it anyway
                    </label>
                  </Alert>
                )}
                {lines.length > 1 && (
                  <div className="flex justify-end">
                    <TextButton danger onClick={() => setLines((before) => before.filter((_, at) => at !== index))}>Remove line</TextButton>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <button type="button" className={`${outlinedActionSmall} self-start`} onClick={() => setLines((before) => [...before, blankLine()])}>
          <Icon name="plus" size={14} />
          Add row
        </button>
        <p className="text-hint text-muted">
          {manual
            ? "Add each line from the invoice. Anything not in your stock list is added to stock."
            : "Items not in your stock list are added as new items, or link them to one you already have. Missed a line? Use Add row."}
        </p>
        {stale && (
          <Alert>
            <b>Stock changed since you started.</b> Confirm anyway to add this invoice on top.
            <div className="mt-2">
              <button type="button" className={outlinedActionSmall} onClick={() => { setStale(false); void confirm(true); }}>Confirm anyway</button>
            </div>
          </Alert>
        )}
        <div className="flex flex-wrap justify-end gap-2.5">
          <button type="button" className={outlinedAction} onClick={() => { setStep("pick"); setFile(null); }}>
            <Icon name="back" size={16} />
            Choose another
          </button>
          <button type="button" className={mainActionSmall} disabled={busy} onClick={() => confirm(false)}>Confirm invoice</button>
        </div>
      </Dialog>
      {linking !== null && lines[linking] && <LinkPicker name={lines[linking]!.name} items={stock} onPick={(item) => link(linking, item as StockRow)} onClose={() => setLinking(null)} />}
    </>
  );
}
