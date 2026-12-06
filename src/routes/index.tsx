import { Link, createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { list } from "~/features/stock/infrastructure/stock-item-repository";
import { onHand, latestDeliveryDates } from "~/features/stock/infrastructure/movement-repository";
import { latestOrderMarks } from "~/features/orders/infrastructure/order-mark-repository";
import { list as listSuppliers } from "~/features/orders/infrastructure/supplier-repository";
import { getLowStock } from "~/features/orders/application/get-low-stock";
import { buildOrders } from "~/features/orders/application/build-orders";
import type { LowStockRow, OrderMessage } from "~/features/orders/domain/types";
import { setupFacts } from "~/features/home/infrastructure/setup-repository";
import { setupSteps, type SetupFacts } from "~/features/home/domain/setup-steps";
import { NavShell, PageBody } from "~/components/nav-shell";
import { PageHeader, Pill } from "~/components/ui/controls";
import { Icon, type IconName } from "~/components/ui/icons";
import { notBuiltYet, useToast } from "~/components/ui/toast";
import { daysLeftLabel, daysLeftTone } from "~/features/stock/ui/days-left-status";
import { card, mainAction, outlinedAction, outlinedActionLarge, pressable } from "~/components/ui-classes";

const homeDataServerFn = createServerFn({ method: "GET" }).handler(async () => {
  const low = await getLowStock(list, onHand, latestOrderMarks, latestDeliveryDates);
  const orders = await buildOrders(() => Promise.resolve(low), listSuppliers);
  return { low, orders, facts: await setupFacts() };
});

export const Route = createFileRoute("/")({
  component: HomePage,
  loader: () => homeDataServerFn(),
});

const STEP_ICONS = ["mic", "file", "up", "plus"] as const satisfies readonly IconName[];

function SetupChecklist({ facts }: { facts: SetupFacts }) {
  const setup = setupSteps(facts);
  if (setup.nextIndex === null) return null;
  return (
    <section className={`${card} flex animate-rise-in flex-col gap-3 p-[18px] [animation-delay:60ms]`}>
      <div>
        <p className="text-[17px] font-bold text-ink">Setup · {setup.doneCount} of 4 done</p>
        <p className="text-sub text-muted">Your stock list comes first, so the invoice and menu match to your names.</p>
      </div>
      <div className="flex flex-col gap-2">
        {setup.steps.map((step, index) => {
          const isNext = index === setup.nextIndex;
          return (
            <Link
              key={step.title}
              to={step.to}
              className={`flex min-h-14 items-center gap-3 rounded-2xl border px-4 py-2.5 text-left ${pressable} ${
                isNext ? "border-ink bg-ink text-white hover:bg-ink/85" : "border-edge bg-white text-ink hover:bg-soft"
              } ${step.done ? "opacity-70" : ""}`}
            >
              <Icon name={step.done ? "check" : (STEP_ICONS[index] ?? "plus")} size={18} />
              <span className="flex flex-col">
                <span className="font-bold">
                  {index + 1}. {step.title}
                </span>
                <span className={`text-hint ${isNext ? "text-white/80" : "text-muted"}`}>
                  {step.done ? "Done" : isNext ? `Next: ${step.hint}` : step.hint}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function HomePage() {
  const { low, orders, facts } = Route.useLoaderData() as { low: LowStockRow[]; orders: OrderMessage[]; facts: SetupFacts };
  const toast = useToast();
  const runningLow = low.filter((row) => !row.onOrder).sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99));
  const nextOrder = orders[0];

  return (
    <NavShell active="home">
      <PageBody narrow>
        <PageHeader eyebrow="Voice Stock Count" title="Today" subtitle="Say what you have. Check it. Confirm." />

        <Link to="/count" className={`${mainAction} animate-rise-in`}>
          <Icon name="mic" size={22} />
          Start counting
        </Link>
        <button
          type="button"
          className={`${outlinedActionLarge} animate-rise-in`}
          onClick={() => toast(notBuiltYet("scan as you go. Use Start counting for now."))}
        >
          <Icon name="video" size={22} />
          Scan as you go (new draft)
        </button>

        <SetupChecklist facts={facts} />

        <section className={`${card} flex animate-rise-in flex-col gap-2 p-[18px] [animation-delay:120ms]`}>
          <div className="flex items-center justify-between">
            <p className="text-[17px] font-bold text-ink">Running low</p>
            <p className="text-hint text-muted">
              {runningLow.length} item{runningLow.length === 1 ? "" : "s"}
            </p>
          </div>
          {runningLow.length === 0 && (
            <p className="text-sub text-muted">{facts.counted ? "Nothing is running low." : "Nothing to order yet. Count a shelf first."}</p>
          )}
          {runningLow.slice(0, 4).map((row) => (
            <Link
              key={row.itemId}
              to="/stock"
              className="-mx-2 flex min-h-11 items-center justify-between gap-2 rounded-xl px-2 py-1.5 transition-colors hover:bg-soft"
            >
              <span className="flex-1 font-semibold text-ink">{row.name}</span>
              <Pill tone={daysLeftTone(row.daysLeft)}>{daysLeftLabel(row.daysLeft)}</Pill>
            </Link>
          ))}
          {runningLow.length > 4 && (
            <Link to="/stock" className="self-start rounded-full px-2 py-2 text-sub font-bold text-link hover:bg-soft">
              See all {runningLow.length} →
            </Link>
          )}
        </section>

        <section className="flex animate-rise-in flex-col gap-1 rounded-2xl bg-soft p-[18px] [animation-delay:180ms]">
          <p className="text-label font-bold uppercase tracking-wide text-muted">Next order</p>
          <p className="text-[20px] font-extrabold text-ink">{nextOrder ? nextOrder.supplierName : "No order planned"}</p>
          <p className="text-sub text-muted">
            {nextOrder
              ? `${nextOrder.lines.length} item${nextOrder.lines.length === 1 ? "" : "s"} ready to send`
              : "Orders you make will show here."}
          </p>
          <Link to="/orders" className={`${outlinedAction} mt-1.5 w-full`}>
            {nextOrder ? "See orders" : "Make an order"}
          </Link>
        </section>

        <div className="flex animate-rise-in gap-2 [animation-delay:240ms]">
          <Link to="/log-sale" className={`${outlinedAction} flex-1`}>
            Log a sale
          </Link>
          <Link to="/invoice" className={`${outlinedAction} flex-1`}>
            Add invoice
          </Link>
        </div>
      </PageBody>
    </NavShell>
  );
}
