import { Link, createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { list } from "~/features/stock/infrastructure/stock-item-repository";
import { onHand, latestDeliveryDates } from "~/features/stock/infrastructure/movement-repository";
import { latestOrderMarks } from "~/features/orders/infrastructure/order-mark-repository";
import { list as listSuppliers } from "~/features/orders/infrastructure/supplier-repository";
import { getLowStock } from "~/features/orders/application/get-low-stock";
import { buildOrders } from "~/features/orders/application/build-orders";
import type { LowStockRow, OrderMessage } from "~/features/orders/domain/types";
import { NavShell, StatusPill } from "~/components/nav-shell";
import { daysLeftLabel, daysLeftTone } from "~/features/stock/ui/days-left-status";
import { card, mainAction, outlinedAction } from "~/components/ui-classes";

const homeDataServerFn = createServerFn({ method: "GET" }).handler(async () => {
  const low = await getLowStock(list, onHand, latestOrderMarks, latestDeliveryDates);
  const orders = await buildOrders(() => Promise.resolve(low), listSuppliers);
  return { low, orders };
});

export const Route = createFileRoute("/")({
  component: HomePage,
  loader: () => homeDataServerFn(),
});

function HomePage() {
  const { low, orders } = Route.useLoaderData() as { low: LowStockRow[]; orders: OrderMessage[] };
  const runningLow = low.filter((row) => !row.onOrder);
  const nextOrder = orders[0];

  return (
    <NavShell active="home">
      <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
        <header className="flex flex-col gap-1">
          <p className="text-eyebrow font-bold uppercase tracking-wide text-link">TODAY</p>
          <h1 className="text-title font-extrabold text-ink">Voice Stock Count</h1>
          <p className="text-sub text-muted">Say what you have. Check it. Confirm.</p>
        </header>

        <Link to="/count" className={`${mainAction} animate-rise-in`}>
          <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
          Start counting
        </Link>

        <section className={`${card} flex animate-rise-in flex-col gap-3 p-4 [animation-delay:60ms]`}>
          <div className="flex items-center justify-between">
            <p className="text-[17px] font-bold text-ink">Running low</p>
            <p className="text-hint text-muted">
              {runningLow.length} item{runningLow.length === 1 ? "" : "s"}
            </p>
          </div>
          {runningLow.length === 0 ? (
            <p className="text-sub text-muted">
              {low.length === 0 ? "Nothing to order yet. Count a shelf first." : "Nothing is running low."}
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {runningLow.slice(0, 4).map((row) => (
                <li key={row.itemId} className="flex items-center justify-between gap-2 border-b border-line pb-2 last:border-0 last:pb-0">
                  <span className="text-sub font-semibold text-ink">{row.name}</span>
                  <StatusPill tone={daysLeftTone(row.daysLeft)}>{daysLeftLabel(row.daysLeft)}</StatusPill>
                </li>
              ))}
            </ul>
          )}
          <Link
            to="/low-stock"
            className="-mx-2 flex h-11 items-center gap-1 self-start rounded-full px-2 text-sub font-bold text-link transition-colors hover:bg-soft"
          >
            See all
            <span aria-hidden="true">→</span>
          </Link>
        </section>

        <section className="flex animate-rise-in flex-col gap-2 rounded-2xl bg-soft p-4 [animation-delay:120ms]">
          <p className="text-label font-bold uppercase tracking-wide text-muted">
            {nextOrder ? "Next order" : "Orders"}
          </p>
          <p className="text-[17px] font-bold text-ink">{nextOrder ? nextOrder.supplierName : "No order needed right now"}</p>
          <p className="text-sub text-muted">
            {nextOrder
              ? `${nextOrder.lines.length} item${nextOrder.lines.length === 1 ? "" : "s"} ready to send`
              : "Orders you make will show here."}
          </p>
          <Link to="/orders" className={`${outlinedAction} mt-1`}>
            {nextOrder ? "See orders" : "Make an order"}
          </Link>
        </section>

        <div className="flex animate-rise-in gap-2 [animation-delay:180ms]">
          <Link to="/log-sale" className={`${outlinedAction} flex-1`}>
            Log a sale
          </Link>
          <Link to="/invoice" className={`${outlinedAction} flex-1`}>
            Add invoice
          </Link>
        </div>
      </main>
    </NavShell>
  );
}
