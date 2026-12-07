import { createServerFn } from "@tanstack/react-start";
import { addAlias, findByAlias, makeMainName, removeAlias, setPhoto, updateItem, type StockItemPatch } from "~/features/stock/infrastructure/stock-item-repository";
import { add, onHand } from "~/features/stock/infrastructure/movement-repository";
import { addStockItem, loadStockRows, type NewItemInput } from "./internal/stock-rows";

export type { NewItemInput, StockRow } from "./internal/stock-rows";

export const stockRowsServerFn = createServerFn({ method: "GET" }).handler(() => loadStockRows());

function checkPatch(patch: StockItemPatch): StockItemPatch {
  const name = patch.name.trim();
  if (name === "") throw new Error("Add a name for this item.");
  const numbers = [patch.contentsSize, patch.thresholdQty, patch.targetQty, patch.packSize ?? 0];
  if (numbers.some((value) => !Number.isFinite(value) || value < 0)) throw new Error("Amounts can't be negative.");
  if (patch.targetQty > 0 && patch.targetQty < patch.thresholdQty) throw new Error("Order up to must be at least Order when below.");
  return { ...patch, name, unit: patch.unit.trim() || "each" };
}

export const updateItemServerFn = createServerFn({ method: "POST" })
  .validator((data: { id: number; patch: StockItemPatch }) => ({ id: data.id, patch: checkPatch(data.patch) }))
  .handler(({ data }) => updateItem(data.id, data.patch));

export const addItemServerFn = createServerFn({ method: "POST" })
  .validator((data: NewItemInput) => data)
  .handler(({ data }) => addStockItem(data));

export const setPhotoServerFn = createServerFn({ method: "POST" })
  .validator((data: { id: number; photo: string | null }) => {
    if (data.photo !== null && (!data.photo.startsWith("data:image/") || data.photo.length > 2_000_000)) throw new Error("That photo is too big or not an image.");
    return data;
  })
  .handler(({ data }) => setPhoto(data.id, data.photo));

export const aliasServerFn = createServerFn({ method: "POST" })
  .validator((data: { id: number; alias: string; action: "add" | "remove" | "main" }) => ({ ...data, alias: data.alias.trim() }))
  .handler(async ({ data }) => {
    if (data.alias === "") return;
    if (data.action === "add") {
      const owner = await findByAlias(data.alias);
      if (owner && owner.id !== data.id) throw new Error(`"${data.alias}" is already a name for ${owner.name}.`);
      await addAlias(data.id, data.alias);
    } else if (data.action === "remove") await removeAlias(data.id, data.alias);
    else await makeMainName(data.id, data.alias);
  });

/** "In stock now" changed by hand: written as a count, so the ledger shows it. */
export const setQuantityServerFn = createServerFn({ method: "POST" })
  .validator((data: { id: number; qty: number }) => {
    if (!Number.isFinite(data.qty) || data.qty < 0) throw new Error("Amounts can't be negative.");
    return data;
  })
  .handler(async ({ data }) => {
    const current = (await onHand()).find((row) => row.itemId === data.id)?.qty ?? 0;
    if (current === data.qty) return;
    await add([{ itemId: data.id, change: data.qty - current, kind: "count" }]);
  });
