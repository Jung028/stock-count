import { createFileRoute, useRouter } from "@tanstack/react-router";
import { NavShell, PageBody } from "~/components/nav-shell";
import { PageHeader, Pill } from "~/components/ui/controls";
import { Icon } from "~/components/ui/icons";
import { useToast } from "~/components/ui/toast";
import { card, mainActionSmall, outlinedActionSmall } from "~/components/ui-classes";
import { useOpenFlow } from "~/components/flows/flow-host";
import { markOrderedServerFn, orderDataServerFn } from "~/server/orders";
import { shortDay } from "~/features/orders/domain/delivery-schedule";
import { orderMessageText } from "~/features/orders/domain/order-suggestion";
import type { SavedOrder } from "~/features/orders/infrastructure/order-repository";
import type { StockRow } from "~/server/stock";

export const Route = createFileRoute("/orders")({
  component: OrdersPage,
  loader: () => orderDataServerFn(),
});

type OrderData = Awaited<ReturnType<typeof orderDataServerFn>>;

const isLow = (row: StockRow) => row.counted && !row.onOrder && (row.status.tone === "bad" || row.status.tone === "warn");

/** Copy that also works where the clipboard API is blocked (an embedded preview, an old phone). */
async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
}

function OrdersPage() {
  const data = Route.useLoaderData() as OrderData;
  const router = useRouter();
  const toast = useToast();
  const openFlow = useOpenFlow();
  const bySupplier = new Map<string, StockRow[]>();
  for (const row of data.stock) {
    if (!row.supplierName) continue;
    bySupplier.set(row.supplierName, [...(bySupplier.get(row.supplierName) ?? []), row]);
  }
  const suppliers = [...bySupplier.keys()].sort((a, b) => a.localeCompare(b));

  const deliveryLabel = (order: SavedOrder) => (order.deliveryDate ? shortDay(order.deliveryDate) : null);
  const messageFor = (order: SavedOrder) =>
    orderMessageText(order.supplierName, deliveryLabel(order), order.lines, data.settings.messageStyle, data.settings.businessName);

  async function markOrdered(order: SavedOrder) {
    await markOrderedServerFn({ data: order.id });
    await router.invalidate();
    toast("Marked as ordered");
  }

  return (
    <NavShell active="orders">
      <PageBody>
        <PageHeader
          eyebrow="Forecast"
          title="Orders"
          subtitle="Messages ready to send to each supplier."
          actions={
            <button type="button" className={mainActionSmall} onClick={() => openFlow("order")}>
              <Icon name="plus" size={18} />
              New order
            </button>
          }
        />

        {suppliers.length > 0 && (
          <div>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <b className="text-[16px]">Your suppliers</b>
              <span className="text-muted">From your invoices</span>
            </div>
            <div className="grid gap-3.5 md:grid-cols-2">
              {suppliers.map((name) => {
                const rows = [...bySupplier.get(name)!].sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99));
                const low = rows.filter(isLow).length;
                const onOrder = rows.filter((row) => row.onOrder).length;
                return (
                  <div key={name} className={`${card} p-5`} data-supplier-card={name}>
                    <div className="flex items-center justify-between gap-2">
                      <b className="text-[16px]">{name}</b>
                      {low ? (
                        <Pill tone="bad">{low} running low</Pill>
                      ) : onOrder ? (
                        <Pill tone="ok">{onOrder} on order</Pill>
                      ) : (
                        <span className="text-muted">
                          {rows.length} item{rows.length === 1 ? "" : "s"}
                        </span>
                      )}
                    </div>
                    {rows.map((row) => (
                      <div key={row.id} className="mt-2 flex items-center justify-between gap-2">
                        <span>{row.name}</span>
                        <span className="text-muted">
                          {row.qty} {row.unit}
                          {row.onOrder ? " · on order" : row.daysLeft !== null ? ` · ${row.daysLeft.toFixed(1)}d left` : ""}
                        </span>
                      </div>
                    ))}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" className={mainActionSmall} onClick={() => openFlow({ key: "order", supplier: name })}>
                        <Icon name="plus" size={16} />
                        Order from {name}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {data.orders.length > 0 && <b className="text-[16px]">Order messages</b>}
        <div className="grid gap-3.5 md:grid-cols-2">
          {data.orders.length === 0 && <div className={`${card} p-5 text-muted`}>No orders yet. Tap New order to make one.</div>}
          {data.orders.map((order) => {
            const done = order.orderedAt !== null;
            const message = messageFor(order);
            return (
              <div key={order.id} className={`${card} flex flex-col gap-2 p-5`} data-order-card={order.supplierName}>
                <div className="flex items-center justify-between gap-2">
                  <b className="text-[16px]">{order.supplierName}</b>
                  {done ? <Pill tone="ok">Ordered</Pill> : <span className="text-muted">Delivery {deliveryLabel(order) ?? "day to be confirmed"}</span>}
                </div>
                {order.lines.map((line, index) => (
                  <div key={index} className="flex items-center justify-between gap-2">
                    <span>{line.name}</span>
                    <b>
                      +{line.quantity} {line.unit}
                    </b>
                  </div>
                ))}
                <div className="whitespace-pre-wrap rounded-[14px] bg-soft p-3.5 text-[14px] leading-[1.45]" data-order-message>
                  {message}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={outlinedActionSmall}
                    onClick={async () => {
                      await copyText(message);
                      toast("Message copied");
                    }}
                  >
                    <Icon name="copy" size={16} />
                    Copy
                  </button>
                  <button type="button" className={mainActionSmall} disabled={done} onClick={() => markOrdered(order)}>
                    <Icon name="check" size={16} />
                    {done ? "Ordered" : "Mark ordered"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </PageBody>
    </NavShell>
  );
}
