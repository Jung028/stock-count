import { createFileRoute, useRouter } from "@tanstack/react-router";
import { NavShell } from "~/components/nav-shell";
import { card, mainActionSmall, outlinedAction } from "~/components/ui-classes";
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
  const [markingId, setMarkingId] = useState<number | null>(null);

  async function handleCopy(message: OrderMessage) {
    await navigator.clipboard.writeText(message.text);
    setCopiedId(message.supplierId);
    setTimeout(() => setCopiedId(null), 2000);
  }

  async function handleMarkOrdered(message: OrderMessage) {
    setMarkingId(message.supplierId);
    try {
      await markOrderedServerFn({ data: { itemIds: message.lines.map((line) => line.itemId) } });
      setMarkedId(message.supplierId);
      await router.invalidate();
    } finally {
      setMarkingId(null);
    }
  }

  return (
    <NavShell active="orders">
      <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
        <header className="flex flex-col gap-1">
          <p className="text-eyebrow font-bold uppercase tracking-wide text-link">FORECAST</p>
          <h1 className="text-title font-extrabold text-ink">Orders</h1>
          <p className="text-sub text-muted">One message per supplier, ready to send.</p>
        </header>

        {markedId !== null && (
          <p role="status" className="animate-rise-in rounded-2xl bg-ok-bg p-3 text-hint font-bold text-ok-text">
            Marked ordered. Stock shows these items as "On order" until the delivery is added.
          </p>
        )}

        {messages.length === 0 ? (
          <div className="flex flex-col gap-1 rounded-2xl bg-soft p-4">
            <p className="text-[17px] font-bold text-ink">Nothing to order right now</p>
            <p className="text-sub text-muted">When stock runs low, a message for each supplier appears here.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {messages.map((message, index) => {
              const marking = markingId === message.supplierId;
              return (
                <div
                  key={message.supplierId}
                  className={`${card} flex animate-rise-in flex-col gap-3 p-3`}
                  style={{ animationDelay: `${index * 60}ms` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sub font-bold text-ink">{message.supplierName}</p>
                    <p className="text-hint text-muted">
                      {message.lines.length} item{message.lines.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <pre className="whitespace-pre-wrap rounded-xl bg-soft p-3 font-sans text-hint text-ink">{message.text}</pre>
                  <div className="flex gap-2">
                    <button type="button" className={`${outlinedAction} flex-1`} onClick={() => handleCopy(message)}>
                      {copiedId === message.supplierId ? "Copied ✓" : "Copy"}
                    </button>
                    <button
                      type="button"
                      className={`${mainActionSmall} flex-1`}
                      onClick={() => handleMarkOrdered(message)}
                      disabled={markingId !== null}
                    >
                      {marking ? "Marking…" : "Mark ordered"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </NavShell>
  );
}
