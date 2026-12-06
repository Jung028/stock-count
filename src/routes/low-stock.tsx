import { Link, createFileRoute } from "@tanstack/react-router";
import { card, outlinedAction } from "~/components/ui-classes";
import { createServerFn } from "@tanstack/react-start";
import { list } from "~/features/stock/infrastructure/stock-item-repository";
import { onHand, latestDeliveryDates } from "~/features/stock/infrastructure/movement-repository";
import { latestOrderMarks } from "~/features/orders/infrastructure/order-mark-repository";
import { getLowStock } from "~/features/orders/application/get-low-stock";
import type { LowStockRow } from "~/features/orders/domain/types";
import { NavShell, StatusPill } from "~/components/nav-shell";
import { daysLeftLabel, daysLeftTone } from "~/features/stock/ui/days-left-status";

const getLowStockServerFn = createServerFn({ method: "GET" }).handler(() =>
  getLowStock(list, onHand, latestOrderMarks, latestDeliveryDates),
);

export const Route = createFileRoute("/low-stock")({
  component: LowStockPage,
  loader: () => getLowStockServerFn(),
});

function LowStockPage() {
  const rows = Route.useLoaderData() as LowStockRow[];

  return (
    <NavShell active="stock">
      <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
        <header className="flex flex-col gap-1">
          <p className="text-eyebrow font-bold uppercase tracking-wide text-link">COUNTS</p>
          <h1 className="text-title font-extrabold text-ink">Stock</h1>
          <p className="text-sub text-muted">What's running low, and how long it lasts.</p>
        </header>

        {rows.length === 0 ? (
          <div className="flex flex-col gap-3 rounded-2xl bg-soft p-4">
            <div className="flex flex-col gap-1">
              <p className="text-[17px] font-bold text-ink">Nothing is low right now</p>
              <p className="text-sub text-muted">Count a shelf and anything under its level shows here.</p>
            </div>
            <Link to="/count" className={outlinedAction}>
              Start counting
            </Link>
          </div>
        ) : (
          <ul className={`${card} flex flex-col gap-3 p-3`}>
            {rows.map((row, index) => (
              <li
                key={row.itemId}
                className="flex animate-rise-in items-center justify-between gap-2 border-b border-line pb-3 last:border-0 last:pb-0"
                style={{ animationDelay: `${index * 40}ms` }}
              >
                <div>
                  <p className="text-sub font-bold text-ink">{row.name}</p>
                  <p className="text-hint text-muted">
                    {row.qty} {row.unit}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <StatusPill tone={daysLeftTone(row.daysLeft)}>{daysLeftLabel(row.daysLeft)}</StatusPill>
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
