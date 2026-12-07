import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { ContentsMeasure } from "~/features/stock/domain/types";
import { matchesSearch } from "~/features/stock/ui/stock-status";
import { NavShell, PageBody } from "~/components/nav-shell";
import { Field, IconTile, PageHeader, Pill, SearchField, inputClass } from "~/components/ui/controls";
import { Dialog } from "~/components/ui/dialog";
import { UnitSelect } from "~/components/ui/unit-select";
import { Icon } from "~/components/ui/icons";
import { useToast } from "~/components/ui/toast";
import { mainActionSmall, outlinedAction, outlinedActionSmall, pressable } from "~/components/ui-classes";
import { useOpenFlow } from "~/components/flows/flow-host";
import { PhotoButton } from "~/components/flows/parts";
import { shrinkImage } from "~/components/flows/photo";
import { aliasServerFn, setPhotoServerFn, setQuantityServerFn, stockRowsServerFn, updateItemServerFn, type StockRow } from "~/server/stock";

export type StockScreenRow = StockRow;

export const Route = createFileRoute("/stock")({
  component: StockPage,
  loader: () => stockRowsServerFn(),
});

const SHOW_NAMES_KEY = "stock.showOtherNames";

function daysText(daysLeft: number | null): string {
  if (daysLeft === null) return "—";
  if (daysLeft < 1) return "Today";
  return `${Math.floor(daysLeft)}d`;
}

function itemDetail(row: StockRow): string {
  if (!row.counted) return "Not counted yet";
  const size = row.contentsMeasure === "each" ? "" : ` · ${row.contentsSize} ${row.contentsMeasure} each`;
  return `${row.qty} ${row.unit}${size}`;
}

function usePhotoSaver() {
  const router = useRouter();
  const toast = useToast();
  return async (id: number, file: File) => {
    try {
      await setPhotoServerFn({ data: { id, photo: await shrinkImage(file) } });
      await router.invalidate();
      toast("Photo updated");
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    }
  };
}

function StockPage() {
  const rows = Route.useLoaderData() as StockRow[];
  const openFlow = useOpenFlow();
  const savePhoto = usePhotoSaver();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [showNames, setShowNames] = useState(true);
  useEffect(() => setShowNames(localStorage.getItem(SHOW_NAMES_KEY) !== "false"), []);
  const shown = rows.filter((row) => matchesSearch(query, row.name, row.otherNames));
  const editingRow = rows.find((row) => row.id === editing) ?? null;

  return (
    <NavShell active="stock">
      <PageBody>
        <PageHeader
          eyebrow="Counts"
          title="Stock"
          subtitle="What you have and how long it lasts."
          actions={
            <>
              <button type="button" className={outlinedAction} onClick={() => openFlow("invoice")}>
                <Icon name="up" size={18} />
                Upload invoice
              </button>
              <button type="button" className={outlinedAction} onClick={() => openFlow("count-manual")}>
                <Icon name="plus" size={18} />
                Add item
              </button>
              <button type="button" className={mainActionSmall} onClick={() => openFlow("count")}>
                <Icon name="mic" size={18} />
                Count a shelf
              </button>
            </>
          }
        />

        <SearchField value={query} onChange={setQuery} placeholder="Search stock" />

        <div className="overflow-hidden rounded-2xl border border-edge bg-white">
          {shown.length === 0 && <p className="p-[18px] text-sub text-muted">{rows.length ? "No items match." : "No stock yet. Tap Count a shelf, or Add item."}</p>}
          {shown.map((row, index) => (
            <div
              key={row.id}
              data-stock-row={row.name}
              className="flex animate-rise-in items-center gap-3 border-b border-line px-4 py-3 last:border-b-0"
              style={{ animationDelay: `${Math.min(index, 10) * 30}ms` }}
            >
              <PhotoButton className={`relative block h-10 w-10 shrink-0 ${pressable}`} onFile={(file) => savePhoto(row.id, file)}>
                <span className="sr-only">Take new photo for {row.name}</span>
                {row.photo ? <img src={row.photo} alt="" className="block h-10 w-10 rounded-xl object-cover" /> : <IconTile name="stock" size={40} />}
                <span className="absolute -bottom-1 -right-1 grid h-[18px] w-[18px] place-items-center rounded-full border-2 border-white bg-sky text-ink">
                  <Icon name="video" size={10} />
                </span>
              </PhotoButton>
              <button type="button" onClick={() => setEditing(row.id)} className="min-w-0 flex-1 text-left">
                <span className="block truncate font-bold text-ink">{row.name}</span>
                <span className="block text-hint text-muted">{itemDetail(row)}</span>
                {showNames && row.otherNames.length > 0 && <span className="block truncate text-[12px] text-link">Also called: {row.otherNames.join(", ")}</span>}
                <span className="mt-1 block sm:hidden">
                  <Pill tone={row.status.tone}>{row.status.label}</Pill>
                </span>
              </button>
              <span className="hidden sm:block">
                <Pill tone={row.status.tone}>{row.status.label}</Pill>
              </span>
              <span
                className={`min-w-10 text-right text-[22px] font-extrabold sm:min-w-14 ${row.daysLeft !== null && row.daysLeft < 1 ? "text-bad-text" : "text-ink"}`}
                aria-label={row.daysLeft === null ? "Days left unknown" : `${daysText(row.daysLeft)} left`}
              >
                {daysText(row.daysLeft)}
              </span>
              <button
                type="button"
                aria-label={`Edit ${row.name}`}
                onClick={() => setEditing(row.id)}
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line hover:bg-soft ${pressable}`}
              >
                <Icon name="edit" size={15} />
              </button>
            </div>
          ))}
        </div>
      </PageBody>
      {editingRow && (
        <EditItemDialog
          row={editingRow}
          unitsInUse={rows.map((row) => row.unit)}
          showNames={showNames}
          onShowNames={(value) => {
            setShowNames(value);
            localStorage.setItem(SHOW_NAMES_KEY, String(value));
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </NavShell>
  );
}

function sameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function EditItemDialog({
  row,
  unitsInUse,
  showNames,
  onShowNames,
  onClose,
}: {
  row: StockRow;
  unitsInUse: string[];
  showNames: boolean; onShowNames: (value: boolean) => void; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const savePhoto = usePhotoSaver();
  const [name, setName] = useState(row.name);
  const [others, setOthers] = useState<string[]>(row.otherNames);
  const [newName, setNewName] = useState("");
  const [qty, setQty] = useState(String(row.qty));
  const [unit, setUnit] = useState(row.unit);
  const [contentsSize, setContentsSize] = useState(row.contentsMeasure === "each" ? "" : String(row.contentsSize || ""));
  // "each" means nothing inside is tracked; the field then starts empty with g picked.
  const [contentsMeasure, setContentsMeasure] = useState<ContentsMeasure>(row.contentsMeasure === "each" ? "g" : row.contentsMeasure);
  const [packSize, setPackSize] = useState(row.packSize ? String(row.packSize) : "");
  const [threshold, setThreshold] = useState(row.thresholdQty ? String(row.thresholdQty) : "");
  const [target, setTarget] = useState(row.targetQty ? String(row.targetQty) : "");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  const below = Number(threshold) || 0;
  const upTo = Number(target) || below;
  const levelSummary = below > 0 ? `Order when below ${below} ${unit}, up to ${upTo} ${unit}.` : "Leave empty if you do not need a suggestion.";

  function addOther() {
    const value = newName.trim();
    if (value && !others.some((other) => sameName(other, value)) && !sameName(value, name)) setOthers([...others, value]);
    setNewName("");
  }

  function makeMain(index: number) {
    const chosen = others[index]!;
    setOthers(others.map((other, at) => (at === index ? name : other)));
    setName(chosen);
  }

  async function save() {
    setSaving(true);
    setProblem("");
    try {
      const finalName = name.trim();
      const viaOtherName = !sameName(finalName, row.name) && row.otherNames.some((other) => sameName(other, finalName));
      // An other name made main: it swaps places with the main name, which stays as an other name.
      if (viaOtherName) await aliasServerFn({ data: { id: row.id, alias: finalName, action: "main" } });
      await updateItemServerFn({
        data: {
          id: row.id,
          patch: {
            name: finalName,
            unit,
            // Left empty: the unit itself is what gets tracked.
            contentsMeasure: Number(contentsSize) > 0 ? contentsMeasure : "each",
            contentsSize: Number(contentsSize) > 0 ? Number(contentsSize) : 1,
            packSize: Number(packSize) > 1 ? Number(packSize) : null,
            thresholdQty: below,
            targetQty: Number(target) || below,
          },
        },
      });
      const before = viaOtherName ? [...row.otherNames.filter((other) => !sameName(other, finalName)), row.name] : row.otherNames;
      for (const other of before) if (!others.some((kept) => sameName(kept, other))) await aliasServerFn({ data: { id: row.id, alias: other, action: "remove" } });
      for (const other of others) if (!before.some((had) => sameName(had, other))) await aliasServerFn({ data: { id: row.id, alias: other, action: "add" } });
      const newQty = Number(qty);
      if (qty.trim() !== "" && Number.isFinite(newQty) && newQty !== row.qty) await setQuantityServerFn({ data: { id: row.id, qty: Math.max(0, newQty) } });
      await router.invalidate();
      onClose();
      toast("Item saved");
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "That didn't save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      title="Edit item"
      subtitle="Nothing changes until you save."
      onClose={onClose}
      footer={
        <>
          <button type="button" className={outlinedAction} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={mainActionSmall} onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save item"}
          </button>
        </>
      }
    >
      <Field label="Name">
        <input className={`${inputClass} font-bold`} value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="In stock now">
          <input className={inputClass} type="number" min={0} step="any" value={qty} onChange={(event) => setQty(event.target.value)} />
        </Field>
        <Field label="Counted in">
          <UnitSelect label="Counted in" value={unit} onChange={setUnit} inUse={unitsInUse} />
        </Field>
      </div>
      <Field label={`One ${unit || "item"} holds (optional)`}>
        <div className="flex gap-2">
          <input
            className={inputClass}
            type="number"
            min={0}
            inputMode="decimal"
            value={contentsSize}
            onChange={(event) => setContentsSize(event.target.value)}
            placeholder="e.g. 395"
          />
          <select className={`${inputClass} w-auto`} value={contentsMeasure} onChange={(event) => setContentsMeasure(event.target.value as ContentsMeasure)} aria-label="g or ml">
            <option value="g">g</option>
            <option value="ml">ml</option>
          </select>
        </div>
      </Field>
      <Field label="Usually bought in packs of (optional)" note="If you buy it in cartons or boxes, say how many are in one. An invoice fills this in for you.">
        <input className={inputClass} type="number" min={0} inputMode="numeric" value={packSize} onChange={(event) => setPackSize(event.target.value)} placeholder="e.g. 12" />
      </Field>
      <div className="flex flex-col gap-1.5">
        <p className="text-hint font-bold text-muted">Order levels (optional)</p>
        <p className="text-hint text-muted">When stock falls below the first number, we suggest an order up to the second.</p>
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="Order when below">
            <input className={inputClass} type="number" min={0} inputMode="decimal" value={threshold} onChange={(event) => setThreshold(event.target.value)} placeholder="e.g. 2" />
          </Field>
          <Field label="Order up to">
            <input className={inputClass} type="number" min={0} inputMode="decimal" value={target} onChange={(event) => setTarget(event.target.value)} placeholder="same" />
          </Field>
        </div>
        <p className="text-hint text-muted">{levelSummary}</p>
      </div>
      <PhotoButton className={`${outlinedActionSmall} self-start`} onFile={(file) => savePhoto(row.id, file)}>
        <Icon name="video" size={14} />
        {row.photo ? "Take new photo" : "Add photo"}
      </PhotoButton>
      <div className="flex flex-col gap-1.5">
        <p className="text-hint font-bold text-muted">Also called</p>
        <p className="text-hint text-muted">Other names for this same item: on invoices, in recipes, or when you count. They all add to one stock number.</p>
        <div className="flex flex-wrap gap-2">
          {others.length === 0 && <span className="text-sub text-muted">None yet.</span>}
          {others.map((other, index) => (
            <span key={other} className="inline-flex items-center gap-1.5 rounded-full bg-sky-soft px-3 py-1 text-[13px] font-bold text-ink" data-other-name={other}>
              {other}
              <button type="button" title="Show this name everywhere" className="text-[11px] font-bold text-link underline" onClick={() => makeMain(index)}>
                Make main
              </button>
              <button type="button" aria-label={`Remove ${other}`} className="grid h-6 w-6 place-items-center" onClick={() => setOthers(others.filter((_, at) => at !== index))}>
                <Icon name="x" size={12} />
              </button>
            </span>
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        <input
          className={inputClass}
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && addOther()}
          placeholder="Add another name, e.g. COND MILK 395G"
          aria-label="Add another name"
        />
        <button type="button" className={mainActionSmall} onClick={addOther}>
          Add
        </button>
      </div>
      <label className="flex items-center gap-2.5 text-[14px]">
        <input type="checkbox" checked={showNames} onChange={(event) => onShowNames(event.target.checked)} />
        Show other names on the Stock list
      </label>
      {row.supplierName && <p className="text-hint text-muted">Supplier: {row.supplierName}</p>}
      {problem && (
        <p role="alert" className="rounded-xl bg-bad-bg px-3.5 py-2.5 text-sub font-bold text-bad-text">
          {problem}
        </p>
      )}
    </Dialog>
  );
}
