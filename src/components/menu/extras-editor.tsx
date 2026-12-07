import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { Icon } from "~/components/ui/icons";
import { useToast } from "~/components/ui/toast";
import { mainActionSmall, outlinedActionSmall } from "~/components/ui-classes";
import { saveMenuExtrasServerFn } from "~/server/menu";
import type { CatalogItem } from "~/features/menu/domain/catalog";

type Row = { stockItemId: number; qty: number };

/** Menu item › Packaging & extras: the stock one serving uses besides its recipe (container, lid, cutlery…). */
export function ExtrasEditor({ item, stock }: { item: CatalogItem; stock: { id: number; name: string; unit: string }[] }) {
  const router = useRouter();
  const toast = useToast();
  const saved: Row[] = item.extras.map((extra) => ({ stockItemId: extra.stockItemId, qty: extra.qty }));
  const [rows, setRows] = useState<Row[]>(saved);
  const [busy, setBusy] = useState(false);
  const changed = JSON.stringify(rows) !== JSON.stringify(saved);

  function update(index: number, patch: Partial<Row>) {
    setRows((before) => before.map((row, at) => (at === index ? { ...row, ...patch } : row)));
  }

  async function save() {
    setBusy(true);
    try {
      await saveMenuExtrasServerFn({ data: { menuItemId: item.id, extras: rows.filter((row) => row.stockItemId > 0) } });
      await router.invalidate();
      toast("Extras saved");
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-extras-editor>
      <div className="mb-1.5 text-[12px] font-bold uppercase tracking-[0.14em] text-muted">Packaging &amp; extras</div>
      <div className="flex flex-col gap-2.5 rounded-2xl border border-line p-4">
        <p className="text-[14px] text-muted">Per serving. Used for catering orders and taken off stock when you log a sale.</p>
        {rows.map((row, index) => (
          <div key={index} className="flex items-center gap-2">
            <select
              aria-label="Extra item"
              className="h-11 min-w-0 flex-1 rounded-xl border border-edge bg-white px-3 text-[16px]"
              value={row.stockItemId || ""}
              onChange={(event) => update(index, { stockItemId: Number(event.target.value) })}
            >
              <option value="">Pick a stock item…</option>
              {stock.map((option) => (
                <option key={option.id} value={option.id} disabled={option.id !== row.stockItemId && rows.some((other) => other.stockItemId === option.id)}>
                  {option.name}
                </option>
              ))}
            </select>
            <input
              aria-label="Per serving"
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              className="h-11 w-20 rounded-xl border border-edge bg-white px-3 text-[16px]"
              value={row.qty}
              onChange={(event) => update(index, { qty: Number(event.target.value) })}
            />
            <button
              type="button"
              aria-label="Remove extra"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-soft"
              onClick={() => setRows((before) => before.filter((_, at) => at !== index))}
            >
              <Icon name="x" size={18} />
            </button>
          </div>
        ))}
        {stock.length === 0 && <p className="text-[14px] text-muted">Add containers, lids and cutlery in Stock first.</p>}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={outlinedActionSmall} disabled={stock.length === 0} onClick={() => setRows((before) => [...before, { stockItemId: 0, qty: 1 }])}>
            <Icon name="plus" size={14} />
            Add extra
          </button>
          {changed && (
            <button type="button" className={mainActionSmall} disabled={busy} onClick={save}>
              Save extras
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
