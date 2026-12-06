import { Link, createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useState, type ReactNode } from "react";
import { list as listStock } from "~/features/stock/infrastructure/stock-item-repository";
import { onHand } from "~/features/stock/infrastructure/movement-repository";
import { list as listSuppliers } from "~/features/orders/infrastructure/supplier-repository";
import { listConfirmed } from "~/features/count/infrastructure/draft-repository";
import { salesByItem } from "~/features/sales/infrastructure/sale-repository";
import { sizeUsage } from "~/features/menu/infrastructure/menu-repository";
import { recentActivity, type ActivityRow } from "~/features/home/infrastructure/activity-repository";
import { NavShell, PageBody } from "~/components/nav-shell";
import { Chip, Field, ListRow, PageHeader, Pill, StatCard, inputClass } from "~/components/ui/controls";
import { Dialog } from "~/components/ui/dialog";
import { Icon, type IconName } from "~/components/ui/icons";
import { notBuiltYet, useToast } from "~/components/ui/toast";
import { mainActionSmall, outlinedAction, outlinedActionSmall, pressable } from "~/components/ui-classes";

const SUBS = {
  reports: { title: "Sales and reports", icon: "bars" },
  invoices: { title: "Invoices", icon: "file" },
  history: { title: "Count history", icon: "clock" },
  suppliers: { title: "Suppliers", icon: "truck" },
  catering: { title: "Catering lids", icon: "truck" },
  cups: { title: "Cup sizes", icon: "menu" },
  people: { title: "People and roles", icon: "more" },
  audit: { title: "Audit trail", icon: "check" },
  settings: { title: "Settings", icon: "gear" },
} as const satisfies Record<string, { title: string; icon: IconName }>;

type SubKey = keyof typeof SUBS;

function isSubKey(value: unknown): value is SubKey {
  return typeof value === "string" && value in SUBS;
}

const moreDataServerFn = createServerFn({ method: "GET" }).handler(async () => {
  const [counts, invoices, suppliers, stock, levels, sales, sizes, activity] = await Promise.all([
    listConfirmed("count"),
    listConfirmed("invoice"),
    listSuppliers(),
    listStock(),
    onHand(),
    salesByItem(7),
    sizeUsage(),
    recentActivity(50),
  ]);
  return {
    counts,
    invoices,
    suppliers: suppliers.map((supplier) => ({
      ...supplier,
      itemCount: stock.filter((item) => item.supplierId === supplier.id).length,
    })),
    stockOuts: levels.filter((level) => level.qty <= 0 || (level.daysLeft !== null && level.daysLeft < 1)).length,
    sales,
    sizes,
    activity,
  };
});

type MoreData = Awaited<ReturnType<typeof moreDataServerFn>>;

export const Route = createFileRoute("/more")({
  validateSearch: (search: Record<string, unknown>): { sub?: SubKey } => (isSubKey(search.sub) ? { sub: search.sub } : {}),
  loader: () => moreDataServerFn(),
  component: MorePage,
});

function MorePage() {
  const { sub } = Route.useSearch();
  const data = Route.useLoaderData() as MoreData;
  return (
    <NavShell active="more">
      <PageBody>{sub ? <SubPage sub={sub} data={data} /> : <MoreList />}</PageBody>
    </NavShell>
  );
}

function MoreList() {
  return (
    <>
      <PageHeader eyebrow="Admin" title="More" subtitle="Reports, records, settings and people." />
      <div className="overflow-hidden rounded-2xl border border-edge bg-white">
        {(Object.keys(SUBS) as SubKey[]).map((key) => (
          <Link
            key={key}
            to="/more"
            search={{ sub: key }}
            className="flex min-h-14 items-center gap-3 border-b border-line px-4 py-3 transition-colors last:border-b-0 hover:bg-soft"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-soft text-ink">
              <Icon name={SUBS[key].icon} size={18} />
            </span>
            <span className="flex-1 font-bold text-ink">{SUBS[key].title}</span>
            <Icon name="chev" size={18} className="text-muted" />
          </Link>
        ))}
      </div>
    </>
  );
}

function BackToMore() {
  return (
    <Link to="/more" className={`${outlinedActionSmall} mb-2.5 self-start`}>
      <Icon name="back" size={16} />
      More
    </Link>
  );
}

function EmptyList({ children }: { children: ReactNode }) {
  return <p className="p-[18px] text-sub text-muted">{children}</p>;
}

function ListCard({ children }: { children: ReactNode }) {
  return <div className="overflow-hidden rounded-2xl border border-edge bg-white">{children}</div>;
}

const dateFormat = new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short" });
const dateTimeFormat = new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function activityText(row: ActivityRow): string {
  const amount = `${Math.abs(row.change)} ${row.unit}`;
  switch (row.kind) {
    case "count":
      return `Counted ${row.itemName}: ${row.change} ${row.unit}`;
    case "delivery":
      return `Invoice added ${amount} of ${row.itemName}`;
    case "sale":
      return `Sale took off ${amount} of ${row.itemName}`;
    default:
      return `Corrected ${row.itemName} by ${row.change} ${row.unit}`;
  }
}

function SubPage({ sub, data }: { sub: SubKey; data: MoreData }) {
  const toast = useToast();
  const { title } = SUBS[sub];
  const header = (actions?: ReactNode) => <PageHeader eyebrow="Admin" title={title} back={<BackToMore />} actions={actions} />;

  if (sub === "reports") {
    const total = data.sales.reduce((sum, row) => sum + row.quantity, 0);
    const best = data.sales[0];
    const top = data.sales.slice(0, 6);
    const most = best?.quantity || 1;
    return (
      <>
        {header()}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <StatCard label="Sold last week" value={total} note="all drinks" />
          <StatCard label="Best seller" value={<span className="text-[24px]">{best ? best.name : "—"}</span>} note={best ? `${best.quantity} sold` : "No sales yet"} />
          <StatCard label="Stock-outs" value={data.stockOuts} note="now" tone="bad" />
        </div>
        <section className="flex flex-col gap-3.5 rounded-2xl border border-edge bg-white p-[18px]">
          <p className="font-bold text-ink">Top drinks</p>
          {top.length === 0 && <p className="text-sub text-muted">No sales yet. Log a sale from Home.</p>}
          {top.map((row) => (
            <div key={row.menuItemId} className="grid grid-cols-[minmax(0,150px)_1fr_44px] items-center gap-3">
              <span className="truncate">{row.name}</span>
              <div className="h-3 rounded-full bg-soft">
                <div className="h-3 rounded-full bg-link" style={{ width: `${Math.round((row.quantity / most) * 100)}%` }} />
              </div>
              <b className="text-right">{row.quantity}</b>
            </div>
          ))}
        </section>
      </>
    );
  }

  if (sub === "invoices") {
    return (
      <>
        {header(
          <>
            <Link to="/invoice" className={outlinedAction}>
              <Icon name="plus" size={18} />
              Add manually
            </Link>
            <Link to="/invoice" className={mainActionSmall}>
              <Icon name="up" size={18} />
              Upload invoice
            </Link>
          </>,
        )}
        <ListCard>
          {data.invoices.length === 0 && <EmptyList>No invoices yet. Tap Upload invoice.</EmptyList>}
          {data.invoices.map((invoice) => (
            <ListRow
              key={invoice.id}
              icon="file"
              title={`Invoice · ${invoice.date ? dateFormat.format(new Date(`${invoice.date}T00:00:00`)) : dateFormat.format(new Date(invoice.confirmedAt))}`}
              subtitle={`${invoice.lineCount} line${invoice.lineCount === 1 ? "" : "s"} · added ${dateTimeFormat.format(new Date(invoice.confirmedAt))}`}
              right={<Pill tone="ok">Matched</Pill>}
            />
          ))}
        </ListCard>
      </>
    );
  }

  if (sub === "history") {
    return (
      <>
        {header()}
        <ListCard>
          {data.counts.length === 0 && <EmptyList>No counts yet. Your confirmed counts will show here.</EmptyList>}
          {data.counts.map((count) => (
            <ListRow
              key={count.id}
              icon="clock"
              title="Count"
              subtitle={dateTimeFormat.format(new Date(count.confirmedAt))}
              right={
                <>
                  <b className="whitespace-nowrap">
                    {count.lineCount} line{count.lineCount === 1 ? "" : "s"}
                  </b>
                  <Pill tone="ok">Confirmed</Pill>
                </>
              }
            />
          ))}
        </ListCard>
      </>
    );
  }

  if (sub === "suppliers") return <SuppliersPage header={header} suppliers={data.suppliers} />;

  if (sub === "catering") {
    return (
      <>
        {header()}
        <div className="flex flex-col gap-2 rounded-2xl bg-soft p-[18px]">
          <p className="font-bold text-ink">Not built yet</p>
          <p className="text-sub text-muted">
            Catering lids works out how many containers, lids and labels a catering order needs. It comes after orders and menu are finished.
          </p>
        </div>
      </>
    );
  }

  if (sub === "cups") {
    return (
      <>
        {header()}
        <button type="button" className={`${mainActionSmall} self-start`} onClick={() => toast(notBuiltYet("adding a cup size here. Add sizes on a menu item."))}>
          <Icon name="plus" size={16} />
          Add size
        </button>
        <ListCard>
          {data.sizes.length === 0 && <EmptyList>No cup sizes yet. They appear when you add sizes to a menu item.</EmptyList>}
          {data.sizes.map((size) => (
            <ListRow
              key={size.label}
              icon="menu"
              title={size.label}
              subtitle={`used in ${size.menuItemCount} menu item${size.menuItemCount === 1 ? "" : "s"}`}
              right={
                <button type="button" className={outlinedActionSmall} onClick={() => toast(notBuiltYet("editing cup sizes"))}>
                  Edit
                </button>
              }
            />
          ))}
        </ListCard>
      </>
    );
  }

  if (sub === "people") {
    return (
      <>
        {header()}
        <ListCard>
          <ListRow icon="more" title="You" subtitle="Owner" right={<Pill tone="ok">Full access</Pill>} />
        </ListCard>
        <p className="text-sub text-muted">Inviting staff with their own sign-in is not built yet.</p>
      </>
    );
  }

  if (sub === "audit") {
    return (
      <>
        {header()}
        <ListCard>
          {data.activity.length === 0 && <EmptyList>Nothing yet. Changes will be listed here.</EmptyList>}
          {data.activity.map((row, index) => (
            <ListRow key={index} icon="check" title={activityText(row)} subtitle={dateTimeFormat.format(new Date(row.at))} />
          ))}
        </ListCard>
      </>
    );
  }

  return <SettingsPage header={header} />;
}

function SettingsPage({ header }: { header: () => ReactNode }) {
  const toast = useToast();
  return (
    <>
      {header()}
      <section className="flex flex-col gap-4 rounded-2xl border border-edge bg-white p-[18px]">
        <Field label="Business name">
          <input className={inputClass} placeholder="e.g. Kopi & Co · Sydney" />
        </Field>
        <Field label="Warn me when stock lasts less than">
          <select className={inputClass} defaultValue="3 days">
            <option>3 days</option>
            <option>5 days</option>
            <option>7 days</option>
          </select>
        </Field>
        <Field label="Order message style">
          <select className={inputClass} defaultValue="Friendly">
            <option>Friendly</option>
            <option>Short</option>
          </select>
        </Field>
        <div className="flex justify-end">
          <button type="button" className={mainActionSmall} onClick={() => toast(notBuiltYet("saving settings"))}>
            Save changes
          </button>
        </div>
      </section>
      <Link to="/signin" className={`${outlinedAction} self-start border-bad-text text-bad-text`}>
        Sign out
      </Link>
    </>
  );
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const PRESETS: { label: string; days: number[] }[] = [
  { label: "Every day", days: [0, 1, 2, 3, 4, 5, 6] },
  { label: "Weekdays", days: [1, 2, 3, 4, 5] },
  { label: "Mon, Wed, Fri", days: [1, 3, 5] },
  { label: "Tue, Thu", days: [2, 4] },
];

function SuppliersPage({ header, suppliers }: { header: (actions?: ReactNode) => ReactNode; suppliers: MoreData["suppliers"] }) {
  const toast = useToast();
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <>
      {header()}
      <button type="button" className={`${mainActionSmall} self-start`} onClick={() => setEditing("")}>
        <Icon name="plus" size={16} />
        Add supplier
      </button>
      <ListCard>
        {suppliers.length === 0 && <EmptyList>No suppliers yet. They appear when you make an order or upload an invoice.</EmptyList>}
        {suppliers.map((supplier) => {
          const days = supplier.deliveryDay ? `Delivers ${supplier.deliveryDay}` : "No delivery days set yet";
          const lead = supplier.leadDays !== null ? ` · order ${supplier.leadDays} day${supplier.leadDays === 1 ? "" : "s"} ahead` : "";
          return (
            <ListRow
              key={supplier.id}
              icon="truck"
              title={supplier.name}
              subtitle={`${days}${lead} · ${supplier.itemCount} item${supplier.itemCount === 1 ? "" : "s"}`}
              right={
                <button type="button" className={outlinedActionSmall} onClick={() => setEditing(supplier.name)}>
                  {supplier.deliveryDay ? "Edit" : "Set days"}
                </button>
              }
            />
          );
        })}
      </ListCard>
      {editing !== null && (
        <DeliveryDaysDialog
          name={editing}
          onClose={() => setEditing(null)}
          onSave={() => toast(notBuiltYet("saving delivery days"))}
        />
      )}
    </>
  );
}

function DeliveryDaysDialog({ name, onClose, onSave }: { name: string; onClose: () => void; onSave: () => void }) {
  const [supplier, setSupplier] = useState(name);
  const [mode, setMode] = useState<"days" | "every" | "any">("days");
  const [days, setDays] = useState<number[]>([1, 3, 5]);
  const [every, setEvery] = useState(2);
  const [lead, setLead] = useState(1);
  const toggle = (day: number) => setDays((current) => (current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort()));

  return (
    <Dialog
      title={name ? `Delivery days · ${name}` : "Add supplier"}
      subtitle="When they deliver, and how early you must order."
      onClose={onClose}
      footer={
        <>
          <button type="button" className={outlinedAction} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={mainActionSmall} onClick={onSave}>
            Save
          </button>
        </>
      }
    >
      {!name && (
        <Field label="Supplier name">
          <input className={inputClass} value={supplier} onChange={(event) => setSupplier(event.target.value)} placeholder="e.g. Metro Dairy" />
        </Field>
      )}
      <div className="flex flex-wrap gap-2">
        <Chip on={mode === "days"} onClick={() => setMode("days")}>
          On set weekdays
        </Chip>
        <Chip on={mode === "every"} onClick={() => setMode("every")}>
          Every few days
        </Chip>
        <Chip on={mode === "any"} onClick={() => setMode("any")}>
          Any day
        </Chip>
      </div>
      {mode === "days" && (
        <>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((label, day) => (
              <Chip key={label} on={days.includes(day)} onClick={() => toggle(day)}>
                {label}
              </Chip>
            ))}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {PRESETS.map((preset) => (
              <button key={preset.label} type="button" className={`min-h-11 text-sub font-bold text-link underline ${pressable}`} onClick={() => setDays(preset.days)}>
                {preset.label}
              </button>
            ))}
          </div>
        </>
      )}
      {mode === "every" && (
        <Field label="Delivers every">
          <div className="flex items-center gap-2">
            <input className={`${inputClass} w-24`} type="number" min={1} value={every} onChange={(event) => setEvery(Math.max(1, Number(event.target.value) || 1))} />
            <span className="text-sub text-muted">days</span>
          </div>
        </Field>
      )}
      <Field label="Order deadline">
        <select className={inputClass} value={lead} onChange={(event) => setLead(Number(event.target.value))}>
          <option value={0}>Same day as delivery</option>
          <option value={1}>1 day before</option>
          <option value={2}>2 days before</option>
          <option value={3}>3 days before</option>
        </select>
      </Field>
      <p className="rounded-xl bg-soft px-3.5 py-2.5 text-sub text-ink">
        {mode === "any"
          ? "Delivers any day you order."
          : mode === "every"
            ? `Delivers every ${every} days. Order ${lead === 0 ? "the same day" : `${lead} day${lead === 1 ? "" : "s"} before`}.`
            : days.length
              ? `Delivers ${days.map((day) => WEEKDAYS[day]).join(", ")}. Order ${lead === 0 ? "the same day" : `${lead} day${lead === 1 ? "" : "s"} before`}.`
              : "Pick at least one delivery day."}
      </p>
    </Dialog>
  );
}
