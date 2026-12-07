import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Dialog } from "~/components/ui/dialog";
import { Icon } from "~/components/ui/icons";
import { Chip, Field, inputClass, Pill } from "~/components/ui/controls";
import { useToast } from "~/components/ui/toast";
import { mainActionSmall, outlinedAction, outlinedActionSmall } from "~/components/ui-classes";
import { createOrderServerFn, keepAtLeastServerFn, orderDataServerFn } from "~/server/orders";
import { deliversOn, deliveryDayLabel, nextDeliveryDates, orderByDay, scheduleDays, WEEKDAY_NAMES } from "~/features/orders/domain/delivery-schedule";
import { suggestForWeek } from "~/features/orders/domain/order-suggestion";
import type { StockRow } from "~/server/stock";
import { DeliveryDaysDialog, sydneyToday } from "./delivery-days-dialog";
import { RoundButton, TextButton } from "./parts";
import type { FlowProps } from "./flow-host";

type OrderData = Awaited<ReturnType<typeof orderDataServerFn>>;

interface Pick {
  on: boolean;
  qty: number;
}

interface OtherRow {
  name: string;
  qty: number;
  unit: string;
}

const UNITS = ["pack", "sleeve", "bottle", "can", "tin", "box", "bag", "carton", "each"];

function same(a: string | null | undefined, b: string | null | undefined): boolean {
  return (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase() && (a ?? "").trim() !== "";
}

function plural(count: number, unit: string): string {
  return count === 1 || unit === "each" ? unit : `${unit}s`;
}

function isLow(row: StockRow): boolean {
  if (!row.counted) return false;
  if (row.thresholdQty > 0) return row.qty < row.thresholdQty;
  return row.daysLeft !== null && row.daysLeft < 3;
}

/** Stock items this supplier sold you before (set on the item, or on a saved order). Null when none. */
function supplierItems(data: OrderData, supplier: string): Set<number> | null {
  if (!supplier.trim()) return null;
  const ids = new Set<number>();
  data.stock.filter((row) => same(row.supplierName, supplier)).forEach((row) => ids.add(row.id));
  data.orders.filter((order) => same(order.supplierName, supplier)).forEach((order) => order.lines.forEach((line) => line.itemId !== null && ids.add(line.itemId)));
  return ids.size ? ids : null;
}

function buildPicks(data: OrderData, supplier: string): Record<number, Pick> {
  const picks: Record<number, Pick> = {};
  for (const row of data.stock) {
    const suggested = suggestForWeek(row) ?? 0;
    picks[row.id] = { on: suggested > 0 && isLow(row) && !row.onOrder, qty: suggested > 0 ? suggested : 1 };
  }
  const mine = supplierItems(data, supplier);
  if (mine) {
    for (const id of Object.keys(picks).map(Number)) if (!mine.has(id)) picks[id]!.on = false;
    if (![...mine].some((id) => picks[id]?.on)) mine.forEach((id) => picks[id] && (picks[id]!.on = true));
  }
  return picks;
}

function statusOf(row: StockRow) {
  if (!row.counted) return <Pill tone="neutral">Not counted</Pill>;
  if (row.thresholdQty > 0) return row.qty <= row.thresholdQty / 2 ? <Pill tone="bad">Low</Pill> : row.qty < row.thresholdQty ? <Pill tone="warn">Low</Pill> : <Pill tone="ok">OK</Pill>;
  if (row.daysLeft !== null) return row.daysLeft < 2 ? <Pill tone="bad">Low</Pill> : row.daysLeft < 4 ? <Pill tone="warn">Low</Pill> : <Pill tone="ok">OK</Pill>;
  return null;
}

export default function OrderFlow({ request, onClose, onDone }: FlowProps) {
  const [data, setData] = useState<OrderData | null>(null);
  const [supplier, setSupplier] = useState(request.supplier ?? "");
  const [day, setDay] = useState("");
  const [otherDate, setOtherDate] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [picks, setPicks] = useState<Record<number, Pick>>({});
  const [others, setOthers] = useState<OtherRow[]>([]);
  const [editingDays, setEditingDays] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();
  const today = sydneyToday();

  async function load(forSupplier: string) {
    const loaded = await orderDataServerFn();
    setData(loaded);
    setPicks(buildPicks(loaded, forSupplier));
    return loaded;
  }

  useEffect(() => {
    load(supplier).then((loaded) => chooseSupplier(supplier, loaded));
  }, []);

  function scheduleOf(name: string, from = data) {
    const found = from?.suppliers.find((entry) => same(entry.name, name));
    return found?.schedule && found.schedule.mode !== "none" ? found.schedule : null;
  }

  function chooseSupplier(name: string, from = data) {
    setSupplier(name);
    setShowAll(false);
    if (from) setPicks(buildPicks(from, name));
    const schedule = scheduleOf(name, from);
    const next = schedule ? nextDeliveryDates(schedule, today, 1) : [];
    if (next[0]) {
      setDay(next[0]);
      setOtherDate(false);
    }
  }

  if (!data) return null;

  const known = [...new Set([...data.invoiceSuppliers, ...data.orders.map((order) => order.supplierName)])];
  const allNames = [...new Set([...data.suppliers.map((entry) => entry.name), ...known])];
  const mine = supplierItems(data, supplier);
  const shown = data.stock.filter((row) => !mine || showAll || mine.has(row.id)).sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99));
  const picked = shown.filter((row) => picks[row.id]?.on);
  const schedule = scheduleOf(supplier);
  const named = supplier.trim();

  function setPick(id: number, patch: Partial<Pick>) {
    setPicks((before) => ({ ...before, [id]: { ...(before[id] ?? { on: false, qty: 1 }), ...patch } }));
  }

  async function keepAtLeast(row: StockRow, value: number) {
    if (!(value > 0)) return;
    await keepAtLeastServerFn({ data: { id: row.id, level: value } });
    toast(`Saved: keep at least ${value} ${plural(value, row.unit)}`);
    const loaded = await orderDataServerFn();
    setData(loaded);
    const updated = loaded.stock.find((entry) => entry.id === row.id);
    const suggested = updated ? (suggestForWeek(updated) ?? 0) : 0;
    setPick(row.id, { on: suggested > 0, qty: suggested > 0 ? suggested : 1 });
  }

  async function create() {
    if (!named) return toast("Add a supplier name");
    const lines = [
      ...data!.stock.filter((row) => picks[row.id]?.on).map((row) => ({ itemId: row.id, name: row.name, quantity: picks[row.id]!.qty, unit: row.unit })),
      ...others.filter((row) => row.name.trim()).map((row) => ({ itemId: null, name: row.name.trim(), quantity: row.qty, unit: row.unit })),
    ];
    if (lines.length === 0) return toast("Pick at least one item");
    setBusy(true);
    try {
      await createOrderServerFn({ data: { supplierName: named, deliveryDate: day || null, lines } });
      toast("Order created");
      await onDone();
      await navigate({ to: "/orders" });
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  if (editingDays) {
    return (
      <DeliveryDaysDialog
        name={allNames.find((entry) => same(entry, supplier)) ?? named}
        schedule={schedule}
        onClose={() => setEditingDays(false)}
        onSaved={async (name) => {
          setEditingDays(false);
          const loaded = await orderDataServerFn();
          setData(loaded);
          chooseSupplier(name, loaded);
        }}
      />
    );
  }

  const next = schedule ? nextDeliveryDates(schedule, today, 4) : [];
  const odd = day !== "" && !next.includes(day);

  return (
    <Dialog
      title="New order"
      subtitle="Add what you need from one supplier."
      onClose={onClose}
      footer={
        <>
          <button type="button" className={outlinedAction} onClick={onClose}>Cancel</button>
          <button type="button" className={mainActionSmall} disabled={busy} onClick={create}>Create order</button>
        </>
      }
    >
      {known.length > 0 && (
        <Field label="Order again from">
          <div className="flex flex-wrap gap-2">
            {known.map((name) => (
              <Chip key={name} on={same(name, supplier)} onClick={() => chooseSupplier(name)}>{name}</Chip>
            ))}
          </div>
        </Field>
      )}
      <Field label="Supplier">
        <input className={inputClass} list="order-suppliers" value={supplier} placeholder="Type a supplier name" onChange={(event) => chooseSupplier(event.target.value)} />
        <datalist id="order-suppliers">{allNames.map((name) => <option key={name} value={name} />)}</datalist>
      </Field>
      {schedule ? (
        <Field label="Delivery day">
          <div className="flex flex-wrap gap-2">
            {next.map((date) => (
              <Chip key={date} on={day === date && !otherDate} onClick={() => { setDay(date); setOtherDate(false); }}>{deliveryDayLabel(date, today)}</Chip>
            ))}
            <Chip on={odd || otherDate} onClick={() => setOtherDate(true)}>Other date</Chip>
          </div>
          {(odd || otherDate) && <input className={inputClass} type="date" aria-label="Delivery day" value={day} onChange={(event) => setDay(event.target.value)} />}
          <span className="text-hint font-medium text-muted">
            {day
              ? deliversOn(schedule, day)
                ? `Order by ${orderByDay(day, schedule)}.`
                : `${named} does not usually deliver on ${WEEKDAY_NAMES[new Date(`${day}T00:00:00Z`).getUTCDay()]}s (${scheduleDays(schedule)}).`
              : `${named} delivers: ${scheduleDays(schedule)}.`}{" "}
            <TextButton onClick={() => setEditingDays(true)}>Edit days</TextButton>
          </span>
        </Field>
      ) : (
        <Field label="Delivery day">
          <input className={inputClass} type="date" aria-label="Delivery day" value={day} onChange={(event) => setDay(event.target.value)} />
          {named && (
            <span className="text-hint font-medium text-muted">
              No delivery days saved for {named}. <TextButton onClick={() => setEditingDays(true)}>Set them</TextButton> and we will suggest the next ones.
            </span>
          )}
        </Field>
      )}
      <Field label="What do you need?">
        <span className="text-hint font-medium text-muted">
          {mine && !showAll ? `Items you bought from ${named} before. ` : ""}Tap Add on each item you need. Low items are picked for you. You can change any amount.
        </span>
        {mine && (
          <span className="self-start">
            <TextButton onClick={() => setShowAll(!showAll)}>{showAll ? `Show only ${named} items` : "Show all stock"}</TextButton>
          </span>
        )}
        <div className="flex flex-col rounded-2xl border border-line px-4">
          {shown.length === 0 && <p className="py-4 text-muted">No stock yet. Count a shelf first, or add an item below.</p>}
          {shown.map((row) => {
            const pick = picks[row.id] ?? { on: false, qty: 1 };
            const suggested = suggestForWeek(row) ?? 0;
            return (
              <div key={row.id} className="flex flex-col gap-2.5 border-b border-line py-3.5 font-medium last:border-b-0" data-order-item>
                <div className="flex items-center gap-2.5">
                  <div className="min-w-0 flex-1">
                    <b className="block text-[17px] text-ink">{row.name}</b>
                    <span className="text-hint text-muted">
                      {row.counted ? `${row.qty} ${plural(row.qty, row.unit)} in stock` : "Not counted yet"}
                      {row.daysLeft !== null && ` · lasts ${row.daysLeft.toFixed(1)} days`}
                      {row.thresholdQty > 0 && ` · level ${row.thresholdQty}`}
                    </span>
                  </div>
                  {statusOf(row)}
                  <Chip on={pick.on} onClick={() => setPick(row.id, { on: !pick.on, qty: pick.qty > 0 ? pick.qty : 1 })}>{pick.on ? "Picked" : "Add"}</Chip>
                </div>
                {pick.on ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <RoundButton icon="minus" label={`Less ${row.name}`} onClick={() => setPick(row.id, { qty: Math.max(1, pick.qty - 1) })} />
                    <input
                      className="h-11 w-[84px] rounded-xl border border-edge text-center text-[18px] font-bold"
                      type="number"
                      min={1}
                      step="any"
                      inputMode="decimal"
                      aria-label={`Amount to order for ${row.name}`}
                      value={pick.qty}
                      onChange={(event) => setPick(row.id, { qty: Number(event.target.value) || 0 })}
                    />
                    <RoundButton icon="plus" label={`More ${row.name}`} onClick={() => setPick(row.id, { qty: pick.qty + 1 })} />
                    <b>{plural(pick.qty, row.unit)}</b>
                  </div>
                ) : (
                  suggested > 0 && <span className="text-hint text-muted">Suggest +{suggested} {plural(suggested, row.unit)}</span>
                )}
                {pick.on && !(row.thresholdQty > 0) && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl bg-soft px-3 py-2.5">
                    <span className="font-bold">Keep at least</span>
                    <input
                      className="h-11 w-[84px] rounded-xl border border-edge px-1.5 text-center"
                      type="number"
                      min={0}
                      step="any"
                      inputMode="decimal"
                      placeholder="e.g. 2"
                      aria-label={`Keep at least, for ${row.name}`}
                      onBlur={(event) => keepAtLeast(row, Number(event.target.value))}
                    />
                    <span className="text-hint text-muted">{plural(2, row.unit)}. Sets the amount to order next time.</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Field>
      {others.length > 0 && (
        <Field label="Other items (not in stock)">
          <div className="flex flex-col overflow-hidden rounded-2xl border border-line">
            {others.map((row, index) => (
              <div key={index} className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 last:border-b-0">
                <input className="h-10 min-w-[140px] flex-1 rounded-xl border border-edge px-3" placeholder="Item" aria-label="Item" value={row.name} autoFocus={row.name === ""} onChange={(event) => setOthers((before) => before.map((entry, at) => (at === index ? { ...entry, name: event.target.value } : entry)))} />
                <input className="h-10 w-20 rounded-xl border border-edge text-center" type="number" min={1} aria-label="Quantity" value={row.qty} onChange={(event) => setOthers((before) => before.map((entry, at) => (at === index ? { ...entry, qty: Number(event.target.value) || 1 } : entry)))} />
                <select className="h-10 rounded-xl border border-edge bg-white px-2.5" aria-label="Unit" value={row.unit} onChange={(event) => setOthers((before) => before.map((entry, at) => (at === index ? { ...entry, unit: event.target.value } : entry)))}>
                  {UNITS.map((unit) => <option key={unit}>{unit}</option>)}
                </select>
                <TextButton danger onClick={() => setOthers((before) => before.filter((_, at) => at !== index))}>Remove</TextButton>
              </div>
            ))}
          </div>
        </Field>
      )}
      <button type="button" className={`${outlinedActionSmall} self-start`} onClick={() => setOthers((before) => [...before, { name: "", qty: 1, unit: "each" }])}>
        <Icon name="plus" size={14} />
        Add an item not in stock
      </button>
      <span className="text-hint font-medium text-muted">
        {picked.length} item{picked.length === 1 ? "" : "s"} selected
      </span>
    </Dialog>
  );
}
