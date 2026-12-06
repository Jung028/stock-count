import { createFileRoute, useRouter } from "@tanstack/react-router";
import { NavShell } from "~/components/nav-shell";
import { card, mainActionSmall, outlinedAction } from "~/components/ui-classes";
import { createServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { addItem, addSize, listItems, setRecipe } from "~/features/menu/infrastructure/menu-repository";
import { list as listStockItems } from "~/features/stock/infrastructure/stock-item-repository";
import type { MenuItemWithSizes, NewRecipeLine } from "~/features/menu/domain/types";
import type { StockItem } from "~/features/stock/domain/types";

const listItemsServerFn = createServerFn({ method: "GET" }).handler(async () => {
  const [menuItems, stockItems] = await Promise.all([listItems(), listStockItems()]);
  return { menuItems, stockItems };
});

const addItemServerFn = createServerFn({ method: "POST" })
  .validator((name: string) => name)
  .handler(async ({ data: name }) => addItem(name));

const addSizeServerFn = createServerFn({ method: "POST" })
  .validator((data: { menuItemId: number; label: string; sortOrder: number }) => data)
  .handler(async ({ data }) => addSize(data.menuItemId, data.label, data.sortOrder));

const saveRecipeServerFn = createServerFn({ method: "POST" })
  .validator((data: { menuItemSizeId: number; lines: NewRecipeLine[] }) => data)
  .handler(async ({ data }) => setRecipe(data.menuItemSizeId, data.lines));

export const Route = createFileRoute("/menu")({
  component: MenuPage,
  loader: () => listItemsServerFn(),
});

function MenuPage() {
  const { menuItems, stockItems } = Route.useLoaderData() as {
    menuItems: MenuItemWithSizes[];
    stockItems: StockItem[];
  };
  const router = useRouter();
  const [newItemName, setNewItemName] = useState("");
  const [newSizeLabel, setNewSizeLabel] = useState<Record<number, string>>({});
  const [draftLines, setDraftLines] = useState<Record<number, NewRecipeLine[]>>({});
  const [pickStockItemId, setPickStockItemId] = useState<Record<number, number>>({});
  const [pickAmount, setPickAmount] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);

  async function refresh() {
    await router.invalidate();
  }

  async function handleAddItem() {
    if (newItemName.trim() === "") return;
    setBusy(true);
    await addItemServerFn({ data: newItemName.trim() });
    setNewItemName("");
    setBusy(false);
    await refresh();
  }

  async function handleAddSize(menuItemId: number, sortOrder: number) {
    const label = (newSizeLabel[menuItemId] ?? "").trim();
    if (label === "") return;
    setBusy(true);
    await addSizeServerFn({ data: { menuItemId, label, sortOrder } });
    setNewSizeLabel((prev) => ({ ...prev, [menuItemId]: "" }));
    setBusy(false);
    await refresh();
  }

  function handleAddLine(sizeId: number) {
    const stockItemId = pickStockItemId[sizeId];
    const amount = Number(pickAmount[sizeId]);
    if (!stockItemId || !(amount > 0)) return;
    setDraftLines((prev) => ({
      ...prev,
      [sizeId]: [...(prev[sizeId] ?? []), { stockItemId, amount }],
    }));
    setPickAmount((prev) => ({ ...prev, [sizeId]: "" }));
  }

  async function handleSaveRecipe(sizeId: number) {
    const lines = draftLines[sizeId] ?? [];
    if (lines.length === 0) return;
    setBusy(true);
    await saveRecipeServerFn({ data: { menuItemSizeId: sizeId, lines } });
    setDraftLines((prev) => ({ ...prev, [sizeId]: [] }));
    setBusy(false);
    await refresh();
  }

  return (
    <NavShell active="menu">
      <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
      <header className="flex flex-col gap-1">
        <p className="text-eyebrow font-bold uppercase tracking-wide text-link">RECIPES</p>
        <h1 className="text-title font-extrabold text-ink">Menu</h1>
        <p className="text-sub text-muted">Drinks, sizes and recipes.</p>
      </header>

      {menuItems.length === 0 && (
        <div className="flex flex-col gap-1 rounded-2xl bg-soft p-4">
          <p className="text-[17px] font-bold text-ink">No menu items yet</p>
          <p className="text-sub text-muted">Add a drink below, then give it sizes and a recipe.</p>
        </div>
      )}

      <ul className="flex flex-col gap-4">
        {menuItems.map((item) => (
          <li key={item.id} className={`${card} flex animate-rise-in flex-col gap-3 p-3`}>
            <p className="text-[17px] font-bold text-ink">{item.name}</p>

            {item.sizes.map((size) => (
              <div key={size.id} className="flex flex-col gap-2 rounded-xl bg-soft p-3">
                <p className="text-sub font-bold text-ink">
                  {size.label} — {size.recipe.length} ingredient{size.recipe.length === 1 ? "" : "s"}
                </p>
                {size.recipe.map((line) => (
                  <p key={line.id} className="text-hint text-muted">
                    {line.amount} {line.unit} {line.stockItemName}
                  </p>
                ))}

                <div className="flex gap-2">
                  <select
                    className="h-11 flex-1 rounded-xl border border-edge bg-white px-2"
                    value={pickStockItemId[size.id] ?? ""}
                    onChange={(e) =>
                      setPickStockItemId((prev) => ({ ...prev, [size.id]: Number(e.target.value) }))
                    }
                    aria-label={`Stock item for ${size.label}`}
                  >
                    <option value="" disabled>
                      {stockItems.length === 0 ? "No stock items yet" : "Choose an item"}
                    </option>
                    {stockItems.map((stockItem) => (
                      <option key={stockItem.id} value={stockItem.id}>
                        {stockItem.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    className="h-11 w-16 rounded-xl border border-edge px-2"
                    value={pickAmount[size.id] ?? ""}
                    onChange={(e) => setPickAmount((prev) => ({ ...prev, [size.id]: e.target.value }))}
                    aria-label={`Amount for ${size.label}`}
                  />
                  <button
                    type="button"
                    className={outlinedAction}
                    onClick={() => handleAddLine(size.id)}
                  >
                    Add line
                  </button>
                </div>

                {(draftLines[size.id]?.length ?? 0) > 0 && (
                  <>
                    <p className="text-hint text-muted">
                      {draftLines[size.id]?.length} line(s) not yet saved.
                    </p>
                    <button
                      type="button"
                      className={mainActionSmall}
                      onClick={() => handleSaveRecipe(size.id)}
                      disabled={busy}
                    >
                      {busy ? "Saving…" : "Save recipe"}
                    </button>
                  </>
                )}
              </div>
            ))}

            <div className="flex gap-2">
              <input
                className="h-11 flex-1 rounded-xl border border-edge px-2"
                placeholder="Size name"
                value={newSizeLabel[item.id] ?? ""}
                onChange={(e) => setNewSizeLabel((prev) => ({ ...prev, [item.id]: e.target.value }))}
                aria-label={`New size for ${item.name}`}
              />
              <button
                type="button"
                className={outlinedAction}
                onClick={() => handleAddSize(item.id, item.sizes.length)}
                disabled={busy}
              >
                Add size
              </button>
            </div>
          </li>
        ))}
      </ul>

      <div className="flex gap-2 rounded-2xl bg-soft p-3">
        <input
          className="h-12 flex-1 rounded-xl border border-edge bg-white px-3"
          value={newItemName}
          onChange={(e) => setNewItemName(e.target.value)}
          placeholder="Flat white"
          aria-label="New menu item name"
        />
        <button
          type="button"
          className={mainActionSmall}
          onClick={handleAddItem}
          disabled={busy || newItemName.trim() === ""}
        >
          Add item
        </button>
      </div>
      </main>
    </NavShell>
  );
}
