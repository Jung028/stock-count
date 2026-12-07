import { useEffect, useState } from "react";
import { Dialog } from "~/components/ui/dialog";
import { Icon } from "~/components/ui/icons";
import { Chip, Field, inputClass, Segmented, Stepper } from "~/components/ui/controls";
import { useToast } from "~/components/ui/toast";
import { mainActionSmall, outlinedAction } from "~/components/ui-classes";
import { logBatchServerFn, logSaleServerFn, saleDataServerFn } from "~/server/sales";
import { formatMl, portionOf, toStockUnits } from "~/features/menu/domain/units";
import type { CatalogItem } from "~/features/menu/domain/catalog";
import type { FlowProps } from "./flow-host";

type SaleData = Awaited<ReturnType<typeof saleDataServerFn>>;

function round(value: number): number {
  return +value.toFixed(2);
}

export interface UseLine {
  name: string;
  text: string;
  ok: boolean;
  takeOff?: number;
  unit?: string;
  have?: number;
  why?: string;
}

/** What `factor` × the recipe takes off each stock item, the same way the server works it out. */
export function recipeUse(item: CatalogItem, factor: number, stock: SaleData["stock"]): UseLine[] {
  return item.ingredients.map((line) => {
    const text = `${round(line.amount * factor)} ${line.measure === "unit" ? line.unit : line.measure}`.trim();
    const stockItem = stock.find((entry) => entry.id === line.stockItemId);
    if (!stockItem) return { name: line.name, text, ok: false, why: "not in stock yet" };
    if (!stockItem.counted) return { name: line.name, text, ok: false, why: "not counted yet, so nothing to take off" };
    const units = toStockUnits(line.amount * factor, line.measure, stockItem);
    if (units === null) return { name: line.name, text, ok: false, why: stockItem.contentsMeasure === "each" ? `set how much is in one ${stockItem.unit}` : "units do not match" };
    return { name: line.name, text, ok: true, takeOff: units, unit: stockItem.unit, have: stockItem.qty };
  });
}

export default function SaleFlow({ onClose, onDone, openFlow }: FlowProps) {
  const [data, setData] = useState<SaleData | null>(null);
  const [itemId, setItemId] = useState<number | null>(null);
  const [mode, setMode] = useState<"cup" | "batch">("cup");
  const [sizeId, setSizeId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [batch, setBatch] = useState("4");
  const [batchUnit, setBatchUnit] = useState<"ml" | "L">("L");
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => {
    saleDataServerFn().then((loaded) => {
      setData(loaded);
      const first = loaded.catalog[0];
      if (first) {
        setItemId(first.id);
        setSizeId(first.sizes[0]?.id ?? null);
      }
    });
  }, []);

  if (!data) return null;

  if (data.catalog.length === 0) {
    return (
      <Dialog
        title="Log a sale"
        subtitle="Add a menu item first, then you can log sales."
        onClose={onClose}
        footer={
          <>
            <button type="button" className={outlinedAction} onClick={onClose}>Close</button>
            <button type="button" className={mainActionSmall} onClick={() => openFlow("menu-add")}>
              <Icon name="plus" size={16} />
              Add menu item
            </button>
          </>
        }
      >
        {null}
      </Dialog>
    );
  }

  const item = data.catalog.find((entry) => entry.id === itemId) ?? data.catalog[0]!;
  const size = item.sizes.find((entry) => entry.id === sizeId) ?? item.sizes[0]!;
  const showSizes = item.sizes.some((entry) => entry.ml !== null);
  const isBatch = mode === "batch" && item.yieldMl !== null;
  const madeMl = (Number(batch) || 0) * (batchUnit === "L" ? 1000 : 1);
  const factor = isBatch ? (item.yieldMl ? madeMl / item.yieldMl : 0) : portionOf(size.ml, item.yieldMl) * quantity;
  const uses = factor > 0 ? recipeUse(item, factor, data.stock) : [];
  const cupMl = (size.ml ?? 0) * quantity;
  const head = isBatch ? `A batch of ${formatMl(madeMl)}` : item.yieldMl && size.ml ? `${quantity} × ${size.label} = ${formatMl(cupMl)}` : `${quantity} × ${item.name}`;

  async function log() {
    if (isBatch && !(madeMl > 0)) {
      toast("Enter how much you made");
      return;
    }
    setBusy(true);
    try {
      const taken = isBatch
        ? await logBatchServerFn({ data: { menuItemId: item.id, madeMl } })
        : await logSaleServerFn({ data: { menuItemSizeId: size.id, quantity } });
      const skipped = uses.filter((use) => !use.ok).length;
      const what = isBatch ? `Batch logged: ${formatMl(madeMl)} of ${item.name}` : `Logged ${quantity} × ${item.name}`;
      toast(`${what}${taken ? ` · ${taken} item${taken === 1 ? "" : "s"} taken off stock` : ""}${skipped ? ` · ${skipped} not taken off` : ""}`);
      await onDone();
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Log a sale"
      subtitle="Records what you sold or made so stock drops."
      onClose={onClose}
      footer={
        <>
          <button type="button" className={outlinedAction} onClick={onClose}>Cancel</button>
          <button type="button" className={mainActionSmall} disabled={busy} onClick={log}>Log sale</button>
        </>
      }
    >
      <Field label="Drink">
        <select
          className={inputClass}
          value={item.id}
          onChange={(event) => {
            const next = data.catalog.find((entry) => entry.id === Number(event.target.value));
            setItemId(next?.id ?? null);
            setSizeId(next?.sizes[0]?.id ?? null);
            setMode("cup");
          }}
        >
          {data.catalog.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select>
      </Field>
      {item.yieldMl !== null && (
        <div className="flex gap-2">
          <Chip on={mode === "cup"} onClick={() => setMode("cup")}>Cups sold</Chip>
          <Chip on={mode === "batch"} onClick={() => setMode("batch")}>Made a batch</Chip>
        </div>
      )}
      {isBatch ? (
        <Field label="How much did you make?">
          <div className="flex gap-2">
            <input className={inputClass} type="number" min={0} step="any" inputMode="decimal" aria-label="How much did you make?" value={batch} onChange={(event) => setBatch(event.target.value)} />
            <select className="h-12 rounded-xl border border-edge bg-white px-3" aria-label="Unit" value={batchUnit} onChange={(event) => setBatchUnit(event.target.value as "ml" | "L")}>
              <option value="ml">ml</option>
              <option value="L">L</option>
            </select>
          </div>
        </Field>
      ) : (
        <>
          {showSizes && (
            <Field label="Size">
              <Segmented
                label="Cup size"
                value={String(size.id)}
                onChange={(value) => setSizeId(Number(value))}
                options={item.sizes.map((entry) => ({
                  value: String(entry.id),
                  label: (
                    <>
                      {entry.label}
                      {entry.ml !== null && <><br /><span className="text-[13px]">{entry.ml} ml</span></>}
                    </>
                  ),
                }))}
              />
            </Field>
          )}
          <Field label="Quantity">
            <Stepper value={quantity} min={1} label={item.name} onChange={(value) => setQuantity(Math.max(1, value))} />
          </Field>
        </>
      )}
      {factor > 0 && (
        <div className="rounded-2xl border border-line p-5 text-[13px] leading-normal" data-sale-preview>
          <b>{head}</b> takes off what you have now (last count or invoice):
          {item.yieldMl !== null && !isBatch && size.ml !== null && (
            <>
              <br />
              <span className="text-muted">
                Share of one batch: {round(Math.round(factor * 1000) / 10)}% ({formatMl(cupMl)} of {formatMl(item.yieldMl)}), so each ingredient is that share of its batch amount.
              </span>
            </>
          )}
          {uses.length === 0 ? (
            <>
              <br />
              <span className="text-muted">This recipe has no ingredients yet.</span>
            </>
          ) : (
            uses.map((use, index) => (
              <span key={index}>
                <br />
                {use.ok ? (
                  <>
                    {use.name} {use.text} → −{round(use.takeOff!)} {use.unit}{" "}
                    <span className="text-muted">
                      have {round(use.have!)}, left {round(Math.max(0, use.have! - use.takeOff!))}
                    </span>
                  </>
                ) : (
                  <>
                    {use.name} {use.text} <span className="text-muted">· not taken off: {use.why}</span>
                  </>
                )}
              </span>
            ))
          )}
        </div>
      )}
    </Dialog>
  );
}
