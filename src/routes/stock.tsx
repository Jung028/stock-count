import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { list, listAliases, updateItem, type StockItemPatch } from "~/features/stock/infrastructure/stock-item-repository";
import { onHand, latestDeliveryDates } from "~/features/stock/infrastructure/movement-repository";
import { latestOrderMarks } from "~/features/orders/infrastructure/order-mark-repository";
import { list as listSuppliers } from "~/features/orders/infrastructure/supplier-repository";
import type { ContentsMeasure } from "~/features/stock/domain/types";
import { matchesSearch, stockStatus, type StatusTone } from "~/features/stock/ui/stock-status";
import { NavShell, PageBody } from "~/components/nav-shell";
import { Field, IconTile, PageHeader, Pill, SearchField, inputClass } from "~/components/ui/controls";
import { Dialog } from "~/components/ui/dialog";
import { Icon } from "~/components/ui/icons";
import { notBuiltYet, useToast } from "~/components/ui/toast";
import { mainActionSmall, outlinedAction, pressable } from "~/components/ui-classes";

export interface StockScreenRow {
  id: number;
  name: string;
  unit: string;
  contentsMeasure: ContentsMeasure;
  contentsSize: number;
  packSize: number | null;
  thresholdQty: number;
  targetQty: number;
  supplierName: string | null;
  otherNames: string[];
  qty: number;
  counted: boolean;
  daysLeft: number | null;
  status: { tone: StatusTone; label: string };
}

const stockScreenServerFn = createServerFn({ method: "GET" }).handler(async (): Promise<StockScreenRow[]> => {
  const [items, levels, aliases, marks, deliveries, suppliers] = await Promise.all([
    list(),
    onHand(),
    listAliases(),
    latestOrderMarks(),
    latestDeliveryDates(),
    listSuppliers(),
  ]);
  const levelById = new Map(levels.map((row) => [row.itemId, row]));
  const supplierName = new Map(suppliers.map((supplier) => [supplier.id, supplier.name]));
  return items
    .map((item) => {
      const level = levelById.get(item.id);
      const mark = marks.get(item.id);
      const delivery = deliveries.get(item.id);
      const onOrder = mark !== undefined && (delivery === undefined || delivery < mark);
      const qty = level?.qty ?? 0;
      const daysLeft = level?.daysLeft ?? null;
      const counted = level !== undefined;
      return {
        ...item,
        supplierName: item.supplierId === null ? null : (supplierName.get(item.supplierId) ?? null),
        otherNames: aliases.get(item.id) ?? [],
        qty,
        counted,
        daysLeft,
        status: stockStatus({ qty, thresholdQty: item.thresholdQty, daysLeft, counted, onOrder }),
      };
    })
    .sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99) || a.name.localeCompare(b.name));
});

function checkPatch(patch: StockItemPatch): StockItemPatch {
  const name = patch.name.trim();
  if (name === "") throw new Error("Add a name for this item.");
  const numbers = [patch.contentsSize, patch.thresholdQty, patch.targetQty, patch.packSize ?? 0];
  if (numbers.some((value) => !Number.isFinite(value) || value < 0)) throw new Error("Amounts can't be negative.");
  if (patch.targetQty > 0 && patch.targetQty < patch.thresholdQty) throw new Error("Order up to must be at least Order when below.");
  return { ...patch, name, unit: patch.unit.trim() || "each" };
}

const updateItemServerFn = createServerFn({ method: "POST" })
  .validator((data: { id: number; patch: StockItemPatch }) => ({ id: data.id, patch: checkPatch(data.patch) }))
  .handler(({ data }) => updateItem(data.id, data.patch));

export const Route = createFileRoute("/stock")({
  component: StockPage,
  loader: () => stockScreenServerFn(),
});

function daysText(daysLeft: number | null): string {
  if (daysLeft === null) return "—";
  if (daysLeft < 1) return "Today";
  return `${Math.floor(daysLeft)}d`;
}

function itemDetail(row: StockScreenRow): string {
  if (!row.counted) return "Not counted yet";
  const size = row.contentsMeasure === "each" ? "" : ` · ${row.contentsSize} ${row.contentsMeasure} each`;
  return `${row.qty} ${row.unit}${size}`;
}

function StockPage() {
  const rows = Route.useLoaderData() as StockScreenRow[];
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<StockScreenRow | null>(null);
  const shown = rows.filter((row) => matchesSearch(query, row.name, row.otherNames));

  return (
    <NavShell active="stock">
      <PageBody>
        <PageHeader
          eyebrow="Counts"
          title="Stock"
          subtitle="What you have and how long it lasts."
          actions={
            <>
              <Link to="/invoice" className={outlinedAction}>
                <Icon name="up" size={18} />
                Upload invoice
              </Link>
              <button type="button" className={outlinedAction} onClick={() => toast(notBuiltYet("adding an item by hand. Count it or add it from an invoice."))}>
                <Icon name="plus" size={18} />
                Add item
              </button>
              <Link to="/count" className={mainActionSmall}>
                <Icon name="mic" size={18} />
                Count a shelf
              </Link>
            </>
          }
        />

        <SearchField value={query} onChange={setQuery} placeholder="Search stock" />

        <div className="overflow-hidden rounded-2xl border border-edge bg-white">
          {shown.length === 0 && (
            <p className="p-[18px] text-sub text-muted">{rows.length ? "No items match." : "No stock yet. Tap Count a shelf, or Upload invoice."}</p>
          )}
          {shown.map((row, index) => (
            <div
              key={row.id}
              className="flex animate-rise-in items-center gap-3 border-b border-line px-4 py-3 last:border-b-0"
              style={{ animationDelay: `${Math.min(index, 10) * 30}ms` }}
            >
              <button
                type="button"
                aria-label={`Take new photo for ${row.name}`}
                title="Take new photo"
                onClick={() => toast(notBuiltYet("item photos"))}
                className={`relative ${pressable}`}
              >
                <IconTile name="stock" size={40} />
                <span className="absolute -bottom-1 -right-1 grid h-[18px] w-[18px] place-items-center rounded-full border-2 border-white bg-link text-white">
                  <Icon name="video" size={10} />
                </span>
              </button>
              <button type="button" onClick={() => setEditing(row)} className="min-w-0 flex-1 text-left">
                <span className="block truncate font-bold text-ink">{row.name}</span>
                <span className="block text-hint text-muted">{itemDetail(row)}</span>
                {row.otherNames.length > 0 && (
                  <span className="block truncate text-[12px] text-link">Also called: {row.otherNames.join(", ")}</span>
                )}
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
                onClick={() => setEditing(row)}
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line hover:bg-soft ${pressable}`}
              >
                <Icon name="edit" size={15} />
              </button>
            </div>
          ))}
        </div>
      </PageBody>
      {editing && <EditItemDialog row={editing} onClose={() => setEditing(null)} />}
    </NavShell>
  );
}

function EditItemDialog({ row, onClose }: { row: StockScreenRow; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(row.name);
  const [unit, setUnit] = useState(row.unit);
  const [contentsSize, setContentsSize] = useState(String(row.contentsSize || ""));
  const [contentsMeasure, setContentsMeasure] = useState<ContentsMeasure>(row.contentsMeasure);
  const [packSize, setPackSize] = useState(row.packSize ? String(row.packSize) : "");
  const [threshold, setThreshold] = useState(row.thresholdQty ? String(row.thresholdQty) : "");
  const [target, setTarget] = useState(row.targetQty ? String(row.targetQty) : "");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  const below = Number(threshold) || 0;
  const upTo = Number(target) || below;
  const levelSummary = below > 0 ? `Order when below ${below} ${unit}, up to ${upTo} ${unit}.` : "Leave empty if you do not need a suggestion.";

  async function save() {
    setSaving(true);
    setProblem("");
    try {
      await updateItemServerFn({
        data: {
          id: row.id,
          patch: {
            name,
            unit,
            contentsMeasure,
            contentsSize: contentsMeasure === "each" ? 1 : Number(contentsSize) || 0,
            packSize: Number(packSize) > 1 ? Number(packSize) : null,
            thresholdQty: below,
            targetQty: Number(target) || below,
          },
        },
      });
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
        <Field label="In stock now" note="Change it with a count.">
          <input className={`${inputClass} bg-soft`} value={row.counted ? row.qty : "Not counted"} readOnly />
        </Field>
        <Field label="Counted in">
          <input className={inputClass} value={unit} onChange={(event) => setUnit(event.target.value)} placeholder="e.g. carton" />
        </Field>
      </div>
      <Field label={`One ${unit || "item"} holds (optional)`}>
        <div className="flex gap-2">
          <input
            className={inputClass}
            type="number"
            min={0}
            inputMode="decimal"
            value={contentsMeasure === "each" ? "" : contentsSize}
            disabled={contentsMeasure === "each"}
            onChange={(event) => setContentsSize(event.target.value)}
            placeholder="e.g. 395"
          />
          <select className={`${inputClass} w-auto`} value={contentsMeasure} onChange={(event) => setContentsMeasure(event.target.value as ContentsMeasure)} aria-label="g or ml">
            <option value="g">g</option>
            <option value="ml">ml</option>
            <option value="each">each</option>
          </select>
        </div>
      </Field>
      <Field label="Usually bought in packs of (optional)" note="If you buy it in cartons or boxes, say how many are in one.">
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
      <div className="flex flex-col gap-1.5">
        <p className="text-hint font-bold text-muted">Also called</p>
        <p className="text-hint text-muted">Other names for this same item: on invoices, in recipes, or when you count.</p>
        <div className="flex flex-wrap gap-2">
          {row.otherNames.length === 0 && <span className="text-sub text-muted">None yet.</span>}
          {row.otherNames.map((other) => (
            <span key={other} className="rounded-full bg-soft px-3 py-1 text-[13px] font-bold text-ink">
              {other}
            </span>
          ))}
        </div>
        <button type="button" className={`${outlinedAction} self-start`} onClick={() => toast(notBuiltYet("editing other names here. They are saved when you link a name in a count or invoice."))}>
          <Icon name="plus" size={16} />
          Add another name
        </button>
      </div>
      {row.supplierName && <p className="text-hint text-muted">Supplier: {row.supplierName}</p>}
      {problem && (
        <p role="alert" className="rounded-xl bg-bad-bg px-3.5 py-2.5 text-sub font-bold text-bad-text">
          {problem}
        </p>
      )}
    </Dialog>
  );
}
