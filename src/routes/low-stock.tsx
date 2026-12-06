import { Link, createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { list } from "~/features/stock/infrastructure/stock-item-repository";
import { onHand } from "~/features/stock/infrastructure/movement-repository";
import { getLowStock } from "~/features/orders/application/get-low-stock";
import type { LowStockRow } from "~/features/orders/domain/types";

const getLowStockServerFn = createServerFn({ method: "GET" }).handler(() => getLowStock(list, onHand));

export const Route = createFileRoute("/low-stock")({
  component: LowStockPage,
  loader: () => getLowStockServerFn(),
});

function LowStockPage() {
  const rows = Route.useLoaderData() as LowStockRow[];

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
      <header className="flex flex-col gap-1">
        <p className="text-eyebrow font-bold uppercase tracking-wide text-link">LOW STOCK</p>
        <h1 className="text-title font-extrabold text-ink">Low stock</h1>
        <p className="text-sub text-muted">Items under their threshold.</p>
      </header>

      {rows.length === 0 ? (
        <p className="text-sub text-muted">Nothing is low right now.</p>
      ) : (
        <ul className="flex flex-col gap-3 rounded-2xl border border-line p-3">
          {rows.map((row) => (
            <li key={row.itemId} className="flex items-center justify-between gap-2 border-b border-line pb-3 last:border-0 last:pb-0">
              <div>
                <p className="text-sub font-bold text-ink">{row.name}</p>
                <p className="text-hint text-muted">
                  {row.qty} {row.unit}
                </p>
              </div>
              <p className="text-sub font-medium text-warn-text">
                {row.daysLeft === null ? "Unknown" : `${Math.floor(row.daysLeft)} days left`}
              </p>
            </li>
          ))}
        </ul>
      )}

      <Link to="/" className="text-link underline">
        Back
      </Link>
    </main>
  );
}
