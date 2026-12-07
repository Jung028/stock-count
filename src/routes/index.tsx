import { Link, createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { list } from "~/features/stock/infrastructure/stock-item-repository";
import {
  onHand,
  latestDeliveryDates,
} from "~/features/stock/infrastructure/movement-repository";
import { latestOrderMarks } from "~/features/orders/infrastructure/order-mark-repository";
import { getLowStock } from "~/features/orders/application/get-low-stock";
import type { LowStockRow } from "~/features/orders/domain/types";
import {
  listOrders,
  type SavedOrder,
} from "~/features/orders/infrastructure/order-repository";
import { getSettings } from "~/shared/infrastructure/settings-repository";
import { shortDay } from "~/features/orders/domain/delivery-schedule";
import { useOpenFlow, type FlowKey } from "~/components/flows/flow-host";
import { setupFacts } from "~/features/home/infrastructure/setup-repository";
import { cateringStillToBuy } from "~/server/internal/catering-data";
import { formatAmount, type ReportRow } from "~/features/catering/domain/report";
import {
  setupSteps,
  type SetupFacts,
} from "~/features/home/domain/setup-steps";
import { NavShell, PageBody } from "~/components/nav-shell";
import { PageHeader, Pill } from "~/components/ui/controls";
import { Icon, type IconName } from "~/components/ui/icons";
import {
  daysLeftLabel,
  daysLeftTone,
} from "~/features/stock/ui/days-left-status";
import {
  card,
  mainAction,
  outlinedAction,
  outlinedActionLarge,
  pressable,
} from "~/components/ui-classes";

const homeDataServerFn = createServerFn({ method: "GET" }).handler(async () => {
  const low = await getLowStock(
    list,
    onHand,
    latestOrderMarks,
    latestDeliveryDates,
  );
  const [orders, facts, settings, cateringBuy] = await Promise.all([
    listOrders(),
    setupFacts(),
    getSettings(),
    cateringStillToBuy(),
  ]);
  return {
    low,
    cateringBuy,
    orders: orders.filter((order) => order.orderedAt === null),
    facts,
    businessName: settings.businessName,
  };
});

export const Route = createFileRoute("/")({
  component: HomePage,
  loader: () => homeDataServerFn(),
});

const STEP_ICONS = [
  "mic",
  "file",
  "up",
  "plus",
] as const satisfies readonly IconName[];
/** What each setup step opens: the count, invoice and menu dialogs, then the Orders screen. */
const STEP_FLOWS: (FlowKey | null)[] = ["count", "invoice", "import", null];

function SetupChecklist({ facts }: { facts: SetupFacts }) {
  const setup = setupSteps(facts);
  const openFlow = useOpenFlow();
  if (setup.nextIndex === null) return null;
  return (
    <section
      className={`${card} flex animate-rise-in flex-col gap-3 p-[18px] [animation-delay:60ms]`}
    >
      <div>
        <p className="text-[17px] font-bold text-ink">
          Setup · {setup.doneCount} of 4 done
        </p>
        <p className="text-sub text-muted">
          Your stock list comes first, so the invoice and menu match to your
          names.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        {setup.steps.map((step, index) => {
          const isNext = index === setup.nextIndex;
          const flow = STEP_FLOWS[index] ?? null;
          const className = `flex min-h-14 items-center gap-3 rounded-2xl border px-4 py-2.5 text-left ${pressable} ${
            isNext
              ? "border-ink bg-ink text-white hover:bg-ink/85"
              : "border-edge bg-white text-ink hover:bg-soft"
          } ${step.done ? "text-muted opacity-70" : ""}`;
          const body = (
            <>
              <Icon
                name={step.done ? "check" : (STEP_ICONS[index] ?? "plus")}
                size={18}
              />
              <span className="flex flex-col">
                <span className="font-bold">
                  {index + 1}. {step.title}
                </span>
                <span
                  className={`text-hint ${isNext ? "text-white/80" : "text-muted"}`}
                >
                  {step.done
                    ? "Done"
                    : isNext
                      ? `Next: ${step.hint}`
                      : step.hint}
                </span>
              </span>
            </>
          );
          return flow ? (
            <button
              key={step.title}
              type="button"
              className={className}
              onClick={() => openFlow(flow)}
            >
              {body}
            </button>
          ) : (
            <Link key={step.title} to={step.to} className={className}>
              {body}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/** Home's view of the Catering page's To buy list: the first few, with a link to the rest. */
function CateringToBuy({ rows }: { rows: (ReportRow & { by: string })[] }) {
  return (
    <section
      aria-label="To buy for catering"
      className={`${card} flex animate-rise-in flex-col gap-2 p-[18px] [animation-delay:150ms]`}
    >
      <div className="flex items-center justify-between">
        <p className="text-[17px] font-bold text-ink">To buy for catering</p>
        <p className="text-hint text-muted">
          {rows.length} item{rows.length === 1 ? "" : "s"}
        </p>
      </div>
      {rows.length === 0 && (
        <p className="text-sub text-muted">
          Nothing to buy for catering.{" "}
          <Link to="/more" search={{ sub: "catering" }} className="font-bold text-link">
            Upload an order
          </Link>
        </p>
      )}
      {rows.slice(0, 4).map((row) => (
        <Link
          key={`${row.stockItemId}:${row.measure}`}
          to="/more"
          search={{ sub: "catering" }}
          data-home-buy={row.name}
          className="-mx-2 flex min-h-11 items-center justify-between gap-2 rounded-xl px-2 py-1.5 transition-colors hover:bg-soft"
        >
          <span className="flex-1 font-semibold text-ink">{row.name}</span>
          <span className="text-sub tabular-nums">
            {row.short === null ? (
              <span className="text-muted">check</span>
            ) : (
              <b className="text-bad-text">buy {formatAmount(row.short, row)}</b>
            )}
            <span className="text-muted"> · {shortDay(row.by)}</span>
          </span>
        </Link>
      ))}
      {rows.length > 4 && (
        <Link
          to="/more"
          search={{ sub: "catering" }}
          className="self-start rounded-full px-2 py-2 text-sub font-bold text-link hover:bg-soft"
        >
          See all {rows.length} →
        </Link>
      )}
    </section>
  );
}

function HomePage() {
  const { low, cateringBuy, orders, facts, businessName } = Route.useLoaderData() as {
    low: LowStockRow[];
    cateringBuy: (ReportRow & { by: string })[];
    orders: SavedOrder[];
    facts: SetupFacts;
    businessName: string;
  };
  const openFlow = useOpenFlow();
  const runningLow = low
    .filter((row) => !row.onOrder)
    .sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99));
  const nextOrder = orders[0];

  return (
    <NavShell active="home">
      <PageBody>
        <PageHeader
          eyebrow={businessName || "Voice Stock Count"}
          title="Today"
          subtitle="Say what you have. Check it. Confirm."
        />

        <div className="grid items-start gap-[22px] lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-[22px]">
            <button
              type="button"
              className={`${mainAction} animate-rise-in`}
              onClick={() => openFlow("count")}
            >
              <Icon name="mic" size={22} />
              Start counting
            </button>
            <button
              type="button"
              className={`${outlinedActionLarge} animate-rise-in`}
              onClick={() => openFlow("scan")}
            >
              <Icon name="video" size={22} />
              Scan as you go (new draft)
            </button>

            <SetupChecklist facts={facts} />
          </div>

          <div className="flex min-w-0 flex-col gap-[22px]">
            <section
              className={`${card} flex animate-rise-in flex-col gap-2 p-[18px] [animation-delay:120ms]`}
            >
              <div className="flex items-center justify-between">
                <p className="text-[17px] font-bold text-ink">Running low</p>
                <p className="text-hint text-muted">
                  {runningLow.length} item{runningLow.length === 1 ? "" : "s"}
                </p>
              </div>
              {runningLow.length === 0 && (
                <p className="text-sub text-muted">
                  {facts.counted
                    ? "Nothing is running low."
                    : "Nothing to order yet. Count a shelf first."}
                </p>
              )}
              {runningLow.slice(0, 4).map((row) => (
                <Link
                  key={row.itemId}
                  to="/stock"
                  className="-mx-2 flex min-h-11 items-center justify-between gap-2 rounded-xl px-2 py-1.5 transition-colors hover:bg-soft"
                >
                  <span className="flex-1 font-semibold text-ink">
                    {row.name}
                  </span>
                  <Pill tone={daysLeftTone(row.daysLeft)}>
                    {daysLeftLabel(row.daysLeft)}
                  </Pill>
                </Link>
              ))}
              {runningLow.length > 4 && (
                <Link
                  to="/stock"
                  className="self-start rounded-full px-2 py-2 text-sub font-bold text-link hover:bg-soft"
                >
                  See all {runningLow.length} →
                </Link>
              )}
            </section>

            <CateringToBuy rows={cateringBuy} />

            <section className="flex animate-rise-in flex-col gap-1 rounded-2xl bg-soft p-[18px] [animation-delay:180ms]">
              <p className="text-label font-bold uppercase tracking-wide text-muted">
                {nextOrder ? "Next delivery" : "Next order"}
              </p>
              <p className="text-[20px] font-extrabold text-ink">
                {nextOrder ? nextOrder.supplierName : "No order planned"}
              </p>
              <p className="text-sub text-muted">
                {nextOrder
                  ? `Delivery ${nextOrder.deliveryDate ? shortDay(nextOrder.deliveryDate) : "day to be confirmed"}`
                  : "Orders you make will show here."}
              </p>
              <Link to="/orders" className={`${outlinedAction} mt-1.5 w-full`}>
                {nextOrder ? "See orders" : "Make an order"}
              </Link>
            </section>

            <div className="flex animate-rise-in gap-2 [animation-delay:240ms]">
              <button
                type="button"
                className={`${outlinedAction} flex-1`}
                onClick={() => openFlow("sale")}
              >
                Log a sale
              </button>
              <button
                type="button"
                className={`${outlinedAction} flex-1`}
                onClick={() => openFlow("invoice")}
              >
                Add invoice
              </button>
            </div>
          </div>
        </div>
      </PageBody>
    </NavShell>
  );
}
