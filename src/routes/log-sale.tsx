import { Link, createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { listItems, getRecipeForSize } from "~/features/menu/infrastructure/menu-repository";
import { recordSale } from "~/features/sales/infrastructure/sale-repository";
import { logSale } from "~/features/sales/application/log-sale";
import { add } from "~/features/stock/infrastructure/movement-repository";
import type { MenuItemWithSizes } from "~/features/menu/domain/types";

const listItemsServerFn = createServerFn({ method: "GET" }).handler(() => listItems());

const logSaleServerFn = createServerFn({ method: "POST" })
  .validator((data: { menuItemSizeId: number; quantity: number }) => data)
  .handler(async ({ data }) => logSale(data.menuItemSizeId, data.quantity, getRecipeForSize, recordSale, add));

export const Route = createFileRoute("/log-sale")({
  component: LogSalePage,
  loader: () => listItemsServerFn(),
});

function LogSalePage() {
  const menuItems = Route.useLoaderData() as MenuItemWithSizes[];
  const [menuItemId, setMenuItemId] = useState<number | "">("");
  const [sizeId, setSizeId] = useState<number | "">("");
  const [quantity, setQuantity] = useState("1");
  const [busy, setBusy] = useState(false);
  const [logged, setLogged] = useState(false);

  const item = menuItems.find((i) => i.id === menuItemId);
  const size = item?.sizes.find((s) => s.id === sizeId);
  const hasRecipe = (size?.recipe.length ?? 0) > 0;
  const quantityNumber = Number(quantity);
  const canLog = size !== undefined && hasRecipe && quantityNumber > 0;

  async function handleLog() {
    if (!size) return;
    setBusy(true);
    setLogged(false);
    await logSaleServerFn({ data: { menuItemSizeId: size.id, quantity: quantityNumber } });
    setBusy(false);
    setLogged(true);
    setQuantity("1");
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
      <header className="flex flex-col gap-1">
        <p className="text-eyebrow font-bold uppercase tracking-wide text-link">LOG A SALE</p>
        <h1 className="text-title font-extrabold text-ink">Log a sale</h1>
        <p className="text-sub text-muted">Pick a drink, a size and how many.</p>
      </header>

      <div className="flex flex-col gap-3 rounded-2xl border border-line p-3">
        <select
          className="h-12 rounded-xl border border-edge bg-white px-3"
          value={menuItemId}
          onChange={(e) => {
            setMenuItemId(e.target.value === "" ? "" : Number(e.target.value));
            setSizeId("");
            setLogged(false);
          }}
          aria-label="Drink"
        >
          <option value="" disabled>
            {menuItems.length === 0 ? "No drinks yet" : "Choose a drink"}
          </option>
          {menuItems.map((menuItem) => (
            <option key={menuItem.id} value={menuItem.id}>
              {menuItem.name}
            </option>
          ))}
        </select>

        <select
          className="h-12 rounded-xl border border-edge bg-white px-3 disabled:opacity-50"
          value={sizeId}
          onChange={(e) => {
            setSizeId(e.target.value === "" ? "" : Number(e.target.value));
            setLogged(false);
          }}
          disabled={!item}
          aria-label="Size"
        >
          <option value="" disabled>
            {item && item.sizes.length === 0 ? "No sizes yet" : "Choose a size"}
          </option>
          {item?.sizes.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>

        <input
          type="number"
          className="h-12 rounded-xl border border-edge px-3"
          value={quantity}
          onChange={(e) => {
            setQuantity(e.target.value);
            setLogged(false);
          }}
          aria-label="Quantity"
        />

        {size && !hasRecipe && <p className="text-hint text-warn-text">This size has no recipe yet.</p>}

        <button
          type="button"
          className="h-14 rounded-full bg-ink px-4 font-medium text-white disabled:opacity-50"
          onClick={handleLog}
          disabled={busy || !canLog}
        >
          Log sale
        </button>

        {logged && <p className="text-sub font-bold text-ok-text">Logged. Stock updated.</p>}
      </div>

      <Link to="/" className="text-link underline">
        Back
      </Link>
    </main>
  );
}
