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
    <NavShell active="home" badges={{ stock: runningLow.length, orders: orders.length }}>
      <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
        <header className="flex flex-col gap-1">
          <p className="text-eyebrow font-bold uppercase tracking-wide text-link">TODAY</p>
          <h1 className="text-title font-extrabold text-ink">Voice Stock Count</h1>
          <p className="text-sub text-muted">Say what you have. Check it. Confirm.</p>
        </header>

        <Link
          to="/count"
          className="flex h-14 items-center justify-center gap-2 rounded-full bg-ink text-[17px] font-bold text-white"
        >
          Start counting
        </Link>

        <section className="flex flex-col gap-3 rounded-2xl border border-line p-4">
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
                  <StatusPill tone={row.daysLeft !== null && row.daysLeft < 1 ? "bad" : "warn"}>
                    {row.daysLeft === null ? "Low" : row.daysLeft < 1 ? "Out soon" : `${Math.round(row.daysLeft)}d left`}
                  </StatusPill>
                </li>
              ))}
            </ul>
          )}
          <Link to="/low-stock" className="h-11 text-sub font-bold text-link">
            See all
          </Link>
        </section>

        <section className="flex flex-col gap-2 rounded-2xl bg-soft p-4">
          <p className="text-label font-bold uppercase tracking-wide text-muted">
            {nextOrder ? "Next order" : "Orders"}
          </p>
          <p className="text-[17px] font-bold text-ink">{nextOrder ? nextOrder.supplierName : "No order needed right now"}</p>
          <p className="text-sub text-muted">
            {nextOrder
              ? `${nextOrder.lines.length} item${nextOrder.lines.length === 1 ? "" : "s"} ready to send`
              : "Orders you make will show here."}
          </p>
          <Link to="/orders" className="mt-1 flex h-11 items-center justify-center rounded-full border border-edge px-4 text-sub font-bold text-ink">
            {nextOrder ? "See orders" : "Make an order"}
          </Link>
        </section>

        <div className="flex gap-2">
          <Link to="/log-sale" className="flex h-12 flex-1 items-center justify-center rounded-full border border-edge text-sub font-bold text-ink">
            Log a sale
          </Link>
          <Link to="/invoice" className="flex h-12 flex-1 items-center justify-center rounded-full border border-edge text-sub font-bold text-ink">
            Add invoice
          </Link>
        </div>
      </main>
    </NavShell>
  );
}
