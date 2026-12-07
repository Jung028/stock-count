import { Link, createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useEffect, useState, type ReactNode } from "react";
import { list as listStock } from "~/features/stock/infrastructure/stock-item-repository";
import { onHand } from "~/features/stock/infrastructure/movement-repository";
import { list as listSuppliers } from "~/features/orders/infrastructure/supplier-repository";
import { listConfirmed } from "~/features/count/infrastructure/draft-repository";
import { salesByItem } from "~/features/sales/infrastructure/sale-repository";
import { recentActivity, type ActivityRow } from "~/features/home/infrastructure/activity-repository";
import { NavShell, PageBody } from "~/components/nav-shell";
import { Field, ListRow, PageHeader, Pill, StatCard, inputClass } from "~/components/ui/controls";
import { Dialog } from "~/components/ui/dialog";
import { Icon, type IconName } from "~/components/ui/icons";
import { useToast } from "~/components/ui/toast";
import { mainActionSmall, outlinedAction, outlinedActionSmall } from "~/components/ui-classes";
import { useOpenFlow } from "~/components/flows/flow-host";
import { TextButton } from "~/components/flows/parts";
import { DeliveryDaysDialog } from "~/components/flows/delivery-days-dialog";
import { listInvoices, type InvoiceSummary } from "~/features/count/infrastructure/invoice-repository";
import { listCatalog, listCupSizes } from "~/features/menu/infrastructure/menu-catalog-repository";
import { getSettings, type AppSettings } from "~/shared/infrastructure/settings-repository";
import { scheduleDays, scheduleLead, shortDay } from "~/features/orders/domain/delivery-schedule";
import { deleteInvoiceServerFn, invoiceAddsServerFn, invoiceFileServerFn } from "~/server/invoice";
import { deleteCupServerFn, saveCupServerFn } from "~/server/menu";
import { clearAllServerFn, saveSettingsServerFn } from "~/server/settings";
import { listOrders } from "~/features/orders/infrastructure/order-repository";
import { CateringPage } from "~/components/catering/catering-page";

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
  const [counts, invoices, suppliers, stock, levels, sales, cups, catalog, activity, settings, orders] = await Promise.all([
    listConfirmed("count"),
    listInvoices(),
    listSuppliers(),
    listStock(),
    onHand(),
    salesByItem(7),
    listCupSizes(),
    listCatalog(),
    recentActivity(50),
    getSettings(),
    listOrders(),
  ]);
  // Suppliers named on orders and invoices are listed too, even before they have delivery days.
  const named = [...suppliers.map((supplier) => supplier.name)];
  for (const name of [...orders.map((order) => order.supplierName), ...invoices.map((invoice) => invoice.supplierName)]) {
    if (name && !named.some((known) => known.toLowerCase() === name.toLowerCase())) named.push(name);
  }
  return {
    counts,
    invoices,
    suppliers: named.map((name) => {
      const supplier = suppliers.find((known) => known.name === name);
      return {
        name,
        schedule: supplier?.schedule && supplier.schedule.mode !== "none" ? supplier.schedule : null,
        itemCount: supplier ? stock.filter((item) => item.supplierId === supplier.id).length : 0,
      };
    }),
    stockOuts: levels.filter((level) => level.daysLeft !== null && level.daysLeft < 1).length,
    sales,
    cups: cups.map((cup) => ({
      ...cup,
      usedIn: catalog.filter((item) => item.sizes.some((size) => size.label.toLowerCase() === cup.name.toLowerCase())).length,
    })),
    activity,
    settings,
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
          {top.length === 0 && <p className="text-sub text-muted">No sales yet. Log a sale from the Menu tab.</p>}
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

  if (sub === "invoices") return <InvoicesPage header={header} invoices={data.invoices} />;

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
        <CateringPage />
      </>
    );
  }

  if (sub === "cups") return <CupsPage header={header} cups={data.cups} />;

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

  return <SettingsPage header={header} settings={data.settings} />;
}

type Header = (actions?: ReactNode) => ReactNode;

function money(value: number): string {
  return `$${value.toFixed(2)}`;
}

function invoiceSubtitle(invoice: InvoiceSummary): string {
  const date = invoice.date ? shortDay(invoice.date).replace(/^\w+ /, "") : dateFormat.format(new Date(invoice.confirmedAt));
  return `${invoice.invoiceNo || "No number"} · ${date}`;
}

function InvoicesPage({ header, invoices }: { header: Header; invoices: InvoiceSummary[] }) {
  const openFlow = useOpenFlow();
  const [viewing, setViewing] = useState<InvoiceSummary | null>(null);
  const [deleting, setDeleting] = useState<InvoiceSummary | null>(null);
  return (
    <>
      {header(
        <>
          <button type="button" className={outlinedAction} onClick={() => openFlow("invoice-manual")}>
            <Icon name="plus" size={18} />
            Add manually
          </button>
          <button type="button" className={mainActionSmall} onClick={() => openFlow("invoice")}>
            <Icon name="up" size={18} />
            Upload invoice
          </button>
        </>,
      )}
      <ListCard>
        {invoices.length === 0 && <EmptyList>No invoices yet. Tap Upload invoice.</EmptyList>}
        {invoices.map((invoice) => (
          <div key={invoice.id} className="flex min-h-14 items-center gap-3 border-b border-line px-4 py-3 last:border-b-0" data-invoice-row={invoice.supplierName ?? ""}>
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default"
              disabled={!invoice.hasFile}
              onClick={() => setViewing(invoice)}
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-soft text-ink">
                <Icon name="file" size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <b className="block truncate">{invoice.supplierName || "Invoice"}</b>
                <span className="block text-hint text-muted">{invoiceSubtitle(invoice)}</span>
              </span>
              <b>{money(invoice.total)}</b>
              <Pill tone="ok">Matched</Pill>
              {invoice.hasFile && <Icon name="chev" size={18} className="text-muted" />}
            </button>
            <TextButton danger onClick={() => setDeleting(invoice)}>
              Delete
            </TextButton>
          </div>
        ))}
      </ListCard>
      {viewing && <InvoiceFileDialog invoice={viewing} onClose={() => setViewing(null)} />}
      {deleting && <DeleteInvoiceDialog invoice={deleting} onClose={() => setDeleting(null)} />}
    </>
  );
}

function InvoiceFileDialog({ invoice, onClose }: { invoice: InvoiceSummary; onClose: () => void }) {
  const [file, setFile] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    invoiceFileServerFn({ data: invoice.id }).then(setFile, () => setFile(null));
  }, [invoice.id]);
  return (
    <Dialog title={invoice.supplierName || "Invoice"} subtitle={invoiceSubtitle(invoice)} onClose={onClose} wide>
      {file === undefined && <p className="text-muted">Opening…</p>}
      {file === null && <p className="text-muted">No file was saved with this invoice.</p>}
      {file?.startsWith("data:application/pdf") && <iframe src={file} title="Invoice PDF" className="h-[68vh] w-full rounded-xl border border-line" />}
      {file && !file.startsWith("data:application/pdf") && <img src={file} alt="Invoice" className="w-full rounded-xl border border-line" />}
    </Dialog>
  );
}

function DeleteInvoiceDialog({ invoice, onClose }: { invoice: InvoiceSummary; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [adds, setAdds] = useState<{ itemName: string; unit: string; qty: number }[] | null>(null);
  const [option, setOption] = useState<"back" | "keep">("back");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    invoiceAddsServerFn({ data: invoice.id }).then(setAdds, () => setAdds([]));
  }, [invoice.id]);

  async function remove() {
    setBusy(true);
    try {
      await deleteInvoiceServerFn({ data: { id: invoice.id, takeOut: option === "back" && (adds?.length ?? 0) > 0 } });
      await router.invalidate();
      onClose();
      toast("Invoice deleted");
    } finally {
      setBusy(false);
    }
  }

  const choice = (value: "back" | "keep", title: string, note: string) => (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-line p-4">
      <input className="mt-1" type="radio" name="invopt" checked={option === value} onChange={() => setOption(value)} />
      <span>
        <b>{title}</b>
        <span className="block text-[13px] text-muted">{note}</span>
      </span>
    </label>
  );

  return (
    <Dialog
      title="Delete this invoice?"
      subtitle={`${invoice.supplierName || "Invoice"} · ${invoiceSubtitle(invoice)} · ${money(invoice.total)}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={outlinedAction} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={`${mainActionSmall} border-bad-text bg-bad-text`} disabled={busy || adds === null} onClick={remove}>
            Delete invoice
          </button>
        </>
      }
    >
      {adds === null ? (
        <p className="text-muted">Checking what it added…</p>
      ) : adds.length ? (
        <>
          <div className="flex flex-col gap-1.5 rounded-2xl border border-line p-4">
            <b className="text-[14px]">This invoice added to your stock:</b>
            {adds.map((add, index) => (
              <div key={index} className="flex justify-between text-[14px]">
                <span>{add.itemName}</span>
                <b>
                  +{add.qty} {add.unit}
                </b>
              </div>
            ))}
          </div>
          {choice("back", "Delete and take these amounts out of stock", "Use this if the invoice was wrong or never arrived.")}
          {choice("keep", "Delete the invoice only", "Stock stays as it is. Use this if the goods did arrive.")}
        </>
      ) : (
        <p className="text-muted">This invoice has no stock changes saved, so only the invoice is removed.</p>
      )}
    </Dialog>
  );
}

function SuppliersPage({ header, suppliers }: { header: Header; suppliers: MoreData["suppliers"] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<MoreData["suppliers"][number] | { name: ""; schedule: null } | null>(null);
  return (
    <>
      {header(
        <button type="button" className={mainActionSmall} onClick={() => setEditing({ name: "", schedule: null })}>
          <Icon name="plus" size={18} />
          Add supplier
        </button>,
      )}
      <ListCard>
        {suppliers.length === 0 && <EmptyList>No suppliers yet. They appear when you make an order or upload an invoice.</EmptyList>}
        {suppliers.map((supplier) => (
          <ListRow
            key={supplier.name}
            icon="truck"
            title={supplier.name}
            subtitle={supplier.schedule ? `${scheduleDays(supplier.schedule)} · ${scheduleLead(supplier.schedule)}` : "No delivery days set yet"}
            right={
              <button type="button" className={outlinedActionSmall} onClick={() => setEditing(supplier)}>
                {supplier.schedule ? "Edit" : "Set days"}
              </button>
            }
          />
        ))}
      </ListCard>
      {editing && (
        <DeliveryDaysDialog
          name={editing.name}
          schedule={editing.schedule}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await router.invalidate();
          }}
        />
      )}
    </>
  );
}

const CUP_UNITS = { ml: 1, L: 1000, "fl oz": 29.5735 } as const;
type CupUnit = keyof typeof CUP_UNITS;

function cupText(ml: number): string {
  return ml >= 1000 ? `${+(ml / 1000).toFixed(2)} L` : `${+ml.toFixed(1)} ml`;
}

function CupsPage({ header, cups }: { header: Header; cups: MoreData["cups"] }) {
  const [editing, setEditing] = useState<MoreData["cups"][number] | "new" | null>(null);
  return (
    <>
      {header()}
      <button type="button" className={`${mainActionSmall} self-start`} onClick={() => setEditing("new")}>
        <Icon name="plus" size={16} />
        Add size
      </button>
      <ListCard>
        {cups.length === 0 && <EmptyList>No cup sizes yet. Add one here, or when you add sizes to a recipe.</EmptyList>}
        {cups.map((cup) => (
          <ListRow
            key={cup.id}
            icon="menu"
            title={cup.name}
            subtitle={`${cupText(cup.ml)} · ${cup.usedIn ? `used in ${cup.usedIn} menu item${cup.usedIn === 1 ? "" : "s"}` : "not used yet"}`}
            right={
              <button type="button" className={outlinedActionSmall} onClick={() => setEditing(cup)}>
                Edit
              </button>
            }
          />
        ))}
      </ListCard>
      {editing && <CupDialog cup={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function CupDialog({ cup, onClose }: { cup: MoreData["cups"][number] | null; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(cup?.name ?? "");
  const [amount, setAmount] = useState(cup ? String(cup.ml) : "");
  const [unit, setUnit] = useState<CupUnit>("ml");
  const ml = Math.round((Number(amount) || 0) * CUP_UNITS[unit] * 10) / 10;

  async function save() {
    if (!name.trim() || !(ml > 0)) {
      toast("Add a name and the size");
      return;
    }
    try {
      await saveCupServerFn({ data: { id: cup?.id ?? null, name, ml } });
      await router.invalidate();
      onClose();
      toast("Size saved. Future sales use it.");
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error));
    }
  }

  async function remove() {
    await deleteCupServerFn({ data: cup!.id });
    await router.invalidate();
    onClose();
  }

  return (
    <Dialog
      title={cup ? "Edit size" : "Add size"}
      subtitle="Name the cup and say how much it holds."
      onClose={onClose}
      footer={
        <>
          {cup && !cup.usedIn && <TextButton danger onClick={remove}>Remove</TextButton>}
          <button type="button" className={outlinedAction} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={mainActionSmall} onClick={save}>
            Save size
          </button>
        </>
      }
    >
      <Field label="Name">
        <input className={inputClass} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Large" />
      </Field>
      <Field label="Size" note={unit !== "ml" && ml > 0 ? `= ${ml} ml. Recipes use ml inside.` : undefined}>
        <div className="flex gap-2">
          <input className={inputClass} type="number" min={0} step="any" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="e.g. 400" />
          <select className={`${inputClass} w-auto`} value={unit} onChange={(event) => setUnit(event.target.value as CupUnit)} aria-label="Unit">
            {Object.keys(CUP_UNITS).map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </div>
      </Field>
      {cup && (
        <div className="rounded-2xl border border-warn-text/40 p-4 text-[13px] leading-[1.5]">
          <b>Heads up:</b> a change applies to future sales only. Counts and sales you already logged keep the old size.
          {cup.usedIn ? ` It will update ${cup.usedIn} menu item${cup.usedIn === 1 ? "" : "s"}.` : ""}
        </div>
      )}
    </Dialog>
  );
}

function SettingsPage({ header, settings }: { header: Header; settings: AppSettings }) {
  const toast = useToast();
  const router = useRouter();
  const navigate = useNavigate();
  const [businessName, setBusinessName] = useState(settings.businessName);
  const [warnDays, setWarnDays] = useState(settings.warnDays);
  const [messageStyle, setMessageStyle] = useState(settings.messageStyle);

  async function save() {
    await saveSettingsServerFn({ data: { businessName, warnDays, messageStyle } });
    await router.invalidate();
    toast("Saved");
  }

  async function clearAll() {
    await clearAllServerFn();
    await router.invalidate();
    await navigate({ to: "/" });
    toast("All data cleared");
  }

  return (
    <>
      {header()}
      <section className="flex flex-col gap-4 rounded-2xl border border-edge bg-white p-[18px]">
        <Field label="Business name">
          <input className={inputClass} value={businessName} onChange={(event) => setBusinessName(event.target.value)} placeholder="e.g. Kopi & Co · Sydney" />
        </Field>
        <Field label="Warn me when stock lasts less than">
          <select className={inputClass} value={warnDays} onChange={(event) => setWarnDays(Number(event.target.value))}>
            {[3, 5, 7].map((days) => (
              <option key={days} value={days}>
                {days} days
              </option>
            ))}
          </select>
        </Field>
        <Field label="Order message style">
          <select className={inputClass} value={messageStyle} onChange={(event) => setMessageStyle(event.target.value as AppSettings["messageStyle"])}>
            <option>Friendly</option>
            <option>Short</option>
          </select>
        </Field>
        <div className="flex justify-end">
          <button type="button" className={mainActionSmall} onClick={save}>
            Save changes
          </button>
        </div>
      </section>
      <section className="flex flex-col gap-2.5 rounded-2xl border border-edge bg-white p-[18px]">
        <b>Test data</b>
        <p className="text-muted">Clear everything to start again from an empty app.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={`${outlinedActionSmall} border-bad-text text-bad-text`} onClick={clearAll}>
            Clear all data
          </button>
        </div>
      </section>
      <Link to="/signin" className={`${outlinedAction} self-start border-bad-text text-bad-text`}>
        Sign out
      </Link>
    </>
  );
}
