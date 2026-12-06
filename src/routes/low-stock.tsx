import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { list } from "~/features/stock/infrastructure/stock-item-repository";
import { onHand, latestDeliveryDates } from "~/features/stock/infrastructure/movement-repository";
import { latestOrderMarks } from "~/features/orders/infrastructure/order-mark-repository";
import { getLowStock } from "~/features/orders/application/get-low-stock";
import type { LowStockRow } from "~/features/orders/domain/types";
import { NavShell, StatusPill } from "~/components/nav-shell";

const getLowStockServerFn = createServerFn({ method: "GET" }).handler(() =>
  getLowStock(list, onHand, latestOrderMarks, latestDeliveryDates),
);

export const Route = createFileRoute("/low-stock")({
  component: LowStockPage,
  loader: () => getLowStockServerFn(),
});

function LowStockPage() {
  const rows = Route.useLoaderData() as LowStockRow[];
  const pendingCount = rows.filter((row) => !row.onOrder).length;

  return (
    <NavShell active="stock" badges={{ stock: pendingCount }}>
      <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
        <header className="flex flex-col gap-1">
          <p className="text-eyebrow font-bold uppercase tracking-wide text-link">COUNTS</p>
          <h1 className="text-title font-extrabold text-ink">Stock</h1>
          <p className="text-sub text-muted">What's running low, and how long it lasts.</p>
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
                <div className="flex flex-col items-end gap-1.5">
                  <StatusPill tone={row.daysLeft !== null && row.daysLeft < 1 ? "bad" : "warn"}>
                    {row.daysLeft === null ? "Low" : row.daysLeft < 1 ? "Out soon" : `${Math.floor(row.daysLeft)}d left`}
                  </StatusPill>
                  {row.onOrder && <p className="text-hint font-bold text-link">On order</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </NavShell>
  );
}
