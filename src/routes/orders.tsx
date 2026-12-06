import { createFileRoute, useRouter } from "@tanstack/react-router";
import { NavShell } from "~/components/nav-shell";
import { createServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { list } from "~/features/stock/infrastructure/stock-item-repository";
import { onHand, latestDeliveryDates } from "~/features/stock/infrastructure/movement-repository";
import { markOrdered as markOrderedRepo, latestOrderMarks } from "~/features/orders/infrastructure/order-mark-repository";
import { list as listSuppliers } from "~/features/orders/infrastructure/supplier-repository";
import { getLowStock } from "~/features/orders/application/get-low-stock";
import { buildOrders } from "~/features/orders/application/build-orders";
import type { OrderMessage } from "~/features/orders/domain/types";

const buildOrdersServerFn = createServerFn({ method: "GET" }).handler(() =>
  buildOrders(() => getLowStock(list, onHand, latestOrderMarks, latestDeliveryDates), listSuppliers),
);

const markOrderedServerFn = createServerFn({ method: "POST" })
  .validator((data: { itemIds: number[] }) => data)
  .handler(async ({ data }) => {
    for (const itemId of data.itemIds) await markOrderedRepo(itemId);
  });

export const Route = createFileRoute("/orders")({
  component: OrdersPage,
  loader: () => buildOrdersServerFn(),
});

function OrdersPage() {
  const messages = Route.useLoaderData() as OrderMessage[];
  const router = useRouter();
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [markedId, setMarkedId] = useState<number | null>(null);

  async function handleCopy(message: OrderMessage) {
    await navigator.clipboard.writeText(message.text);
    setCopiedId(message.supplierId);
    setTimeout(() => setCopiedId(null), 2000);
  }

  async function handleMarkOrdered(message: OrderMessage) {
    await markOrderedServerFn({ data: { itemIds: message.lines.map((line) => line.itemId) } });
    setMarkedId(message.supplierId);
    router.invalidate();
  }

  return (
    <NavShell active="orders" badges={{ orders: messages.length }}>
      <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
        <header className="flex flex-col gap-1">
          <p className="text-eyebrow font-bold uppercase tracking-wide text-link">FORECAST</p>
          <h1 className="text-title font-extrabold text-ink">Orders</h1>
          <p className="text-sub text-muted">One message per supplier, ready to send.</p>
        </header>

        {messages.length === 0 ? (
          <p className="text-sub text-muted">Nothing to order right now.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {messages.map((message) => (
              <div key={message.supplierId} className="flex flex-col gap-3 rounded-2xl border border-line p-3">
                <p className="text-sub font-bold text-ink">{message.supplierName}</p>
                <pre className="whitespace-pre-wrap rounded-xl bg-soft p-3 text-hint text-ink">{message.text}</pre>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="h-11 flex-1 rounded-full border border-edge px-4 font-medium text-ink"
                    onClick={() => handleCopy(message)}
                  >
                    {copiedId === message.supplierId ? "Copied" : "Copy"}
                  </button>
                  <button
                    type="button"
                    className="h-11 flex-1 rounded-full bg-ink px-4 font-medium text-white"
                    onClick={() => handleMarkOrdered(message)}
                  >
                    Mark ordered
                  </button>
                </div>
                {markedId === message.supplierId && <p className="text-hint font-bold text-ok-text">Marked ordered.</p>}
              </div>
            ))}
          </div>
        )}
      </main>
    </NavShell>
  );
}
