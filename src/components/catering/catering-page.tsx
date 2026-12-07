import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Pill, inputClass } from "~/components/ui/controls";
import { Dialog } from "~/components/ui/dialog";
import { TextButton } from "~/components/flows/parts";
import { Icon } from "~/components/ui/icons";
import { useToast } from "~/components/ui/toast";
import { mainActionSmall, outlinedAction, outlinedActionSmall } from "~/components/ui-classes";
import { shortDay } from "~/features/orders/domain/delivery-schedule";
import type { CateringLine, CateringOrder, Need } from "~/features/catering/domain/needs";
import type { OrderReport, ReportRow } from "~/features/catering/domain/report";
import { formatMl } from "~/features/menu/domain/units";
import {
  cateringDataServerFn, deleteCateringOrderServerFn, readCateringPdfServerFn, saveCateringOrderServerFn, type CateringData,
} from "~/server/catering";

type Review = { orderRef: string; date: string; lines: CateringLine[] };

const card = "rounded-2xl border border-line bg-white";
const row = "flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3.5 last:border-b-0";
const sectionTitle = "mb-2 text-[12px] font-bold uppercase tracking-[0.14em] text-muted";
const blankLine = (): CateringLine => ({ dish: "", qty: 1, menuItemId: null });

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the file"));
    reader.readAsDataURL(file);
  });
}

function amount(value: number, row: ReportRow): string {
  const n = (x: number) => String(+x.toFixed(2));
  if (row.measure === "g") return value >= 1000 ? `${n(value / 1000)} kg` : `${n(value)} g`;
  if (row.measure === "ml") return formatMl(value);
  if (row.measure === "unit") return `${n(value)} ${row.unit}`;
  return n(value);
}

function ReportRows({ title, rows, empty }: { title: string; rows: ReportRow[]; empty: string }) {
  return (
    <div>
      <div className={sectionTitle}>{title}</div>
      <div className={card}>
        {rows.length === 0 && <p className="px-4 py-3.5 text-muted">{empty}</p>}
        {rows.map((r) => (
          <div key={`${r.stockItemId}:${r.measure}`} data-report-row={r.name} className={row}>
            <span className="font-semibold">{r.name}</span>
            <span className="text-[15px] tabular-nums">
              <span className="text-muted">need {amount(r.need, r)} · have {r.have === null ? "—" : amount(r.have, r)} · </span>
              {r.short === null ? <span className="text-muted">check</span> : r.short > 0 ? <b className="text-bad-text">short {amount(r.short, r)}</b> : <span className="font-semibold text-ok-text">enough</span>}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function OrderDialog({ order, report, onClose, onDelete }: { order: CateringOrder; report: OrderReport; onClose: () => void; onDelete: () => void }) {
  return (
    <Dialog
      title={`${shortDay(order.deliveryDate)}${order.orderRef ? ` · #${order.orderRef}` : ""}`}
      subtitle={`${order.lines.reduce((sum, line) => sum + line.qty, 0)} items`}
      onClose={onClose}
      footer={<TextButton danger onClick={onDelete}>Delete order</TextButton>}
    >
      <div>
        <div className={sectionTitle}>Dishes</div>
        <div className={card}>
          {report.dishes.map((dish, index) => (
            <div key={index} className={row}>
              <span className="font-semibold">
                {dish.dish} × {dish.qty}
              </span>
              {dish.status === "not-on-menu" && <Pill tone="warn">Not on your menu</Pill>}
              {dish.status === "no-recipe" && <Pill tone="warn">No recipe</Pill>}
            </div>
          ))}
        </div>
      </div>
      <ReportRows title="Ingredients needed" rows={report.ingredients} empty="No recipes for these dishes yet." />
      <ReportRows title="Packaging & extras" rows={report.extras} empty="No extras set for these dishes." />
    </Dialog>
  );
}

function groupByDate(needs: Need[]): [string, Need[]][] {
  const groups = new Map<string, Need[]>();
  for (const need of needs) groups.set(need.by, [...(groups.get(need.by) ?? []), need]);
  return [...groups];
}

/** More › Catering: upload an order PDF and see the packaging and extras to buy before it is due. */
export function CateringPage({ header }: { header: (actions?: ReactNode) => ReactNode }) {
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [data, setData] = useState<CateringData | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [openOrder, setOpenOrder] = useState<string | null>(null);

  const reload = () => cateringDataServerFn().then(setData);
  useEffect(() => {
    void reload();
  }, []);

  async function upload(file: File) {
    setReading(true);
    setReadError("");
    setReview(null);
    try {
      const outcome = await readCateringPdfServerFn({ data: { file: await readAsDataUrl(file) } });
      if (outcome.kind === "error") setReadError(outcome.message);
      else setReview({ orderRef: outcome.orderRef, date: outcome.date, lines: outcome.lines });
    } catch (err) {
      setReadError(err instanceof Error ? err.message : String(err));
    } finally {
      setReading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function addManually() {
    setReadError("");
    setReview({ orderRef: "", date: "", lines: [blankLine()] });
  }

  function updateLine(index: number, patch: Partial<CateringLine>) {
    setReview((before) => before && { ...before, lines: before.lines.map((line, at) => (at === index ? { ...line, ...patch } : line)) });
  }

  async function save() {
    if (!review) return;
    setSaving(true);
    try {
      await saveCateringOrderServerFn({ data: { orderRef: review.orderRef, deliveryDate: review.date, lines: review.lines } });
      setReview(null);
      await reload();
      toast("Order saved");
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    await deleteCateringOrderServerFn({ data: id });
    setOpenOrder(null);
    await reload();
    toast("Order deleted");
  }

  const actions = (
    <>
      <input
        ref={fileInput}
        type="file"
        accept="application/pdf"
        className="hidden"
        aria-label="Order PDF"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      <button type="button" className={outlinedAction} disabled title="Coming soon">
        Connect WhatsApp
        <span className="text-[12px] font-semibold text-muted">Coming soon</span>
      </button>
      <button type="button" className={mainActionSmall} disabled={reading} onClick={() => fileInput.current?.click()}>
        <Icon name="up" size={18} />
        {reading ? "Reading…" : "Upload order PDF"}
      </button>
    </>
  );

  const result = data?.result;
  const groups = result ? groupByDate(result.needs) : [];
  const gaps = (result?.unmatched.length ?? 0) + (result?.noExtras.length ?? 0);

  return (
    <>
      {header(actions)}

      {readError && (
        <div className={`${card} ${row}`} role="alert">
          <span>{readError}</span>
          <button type="button" className={outlinedActionSmall} onClick={addManually}>Add manually</button>
        </div>
      )}

      {review && data && (
        <section className={`${card} flex flex-col gap-3 p-4`} aria-label="Check the order">
          <div className={sectionTitle}>Check the order</div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-[14px] font-semibold">
              Delivery date
              <input type="date" className={inputClass} value={review.date} onChange={(event) => setReview({ ...review, date: event.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-[14px] font-semibold">
              Order number
              <input className={inputClass} value={review.orderRef} placeholder="Optional" onChange={(event) => setReview({ ...review, orderRef: event.target.value })} />
            </label>
          </div>
          {review.lines.map((line, index) => (
            <div key={index} className="grid grid-cols-[1fr_76px_44px] items-center gap-2 border-t border-line pt-3 sm:grid-cols-[1.3fr_1.3fr_84px_44px]">
              <input aria-label="Dish" className={`${inputClass} col-span-3 sm:col-span-1`} value={line.dish} placeholder="Dish" onChange={(event) => updateLine(index, { dish: event.target.value })} />
              <select
                aria-label="Menu item"
                className="h-12 min-w-0 rounded-xl border border-edge bg-white px-3 text-[16px]"
                value={line.menuItemId ?? ""}
                onChange={(event) => updateLine(index, { menuItemId: event.target.value ? Number(event.target.value) : null })}
              >
                <option value="">Not on menu</option>
                {data.menu.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
              <input aria-label="Qty" type="number" min={1} className={inputClass} value={line.qty} onChange={(event) => updateLine(index, { qty: Number(event.target.value) })} />
              <button
                type="button"
                aria-label="Remove dish"
                className="grid h-11 w-11 place-items-center rounded-xl text-muted hover:bg-soft"
                onClick={() => setReview({ ...review, lines: review.lines.filter((_, at) => at !== index) })}
              >
                <Icon name="x" size={18} />
              </button>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={outlinedActionSmall} onClick={() => setReview({ ...review, lines: [...review.lines, blankLine()] })}>
              <Icon name="plus" size={14} />
              Add dish
            </button>
            <span className="flex-1" />
            <button type="button" className={outlinedActionSmall} onClick={() => setReview(null)}>Cancel</button>
            <button type="button" className={mainActionSmall} disabled={saving} onClick={save}>Save order</button>
          </div>
        </section>
      )}

      {data && data.orders.length === 0 && !review && !readError && (
        <div className={`${card} ${row}`}>
          <span className="text-muted">Upload a catering order PDF to see what packaging to buy.</span>
          <button type="button" className={outlinedActionSmall} onClick={addManually}>Add manually</button>
        </div>
      )}

      {groups.map(([date, needs]) => (
        <section key={date} aria-label={`Buy before ${shortDay(date)}`}>
          <div className={sectionTitle}>Buy before {shortDay(date)}</div>
          <div className={card}>
            {needs.map((need) => (
              <div key={need.stockItemId} data-need={need.name} className={row}>
                <span className="font-semibold">{need.name}</span>
                <span className="text-[15px] tabular-nums">
                  <span className="text-muted">need {need.need} · have {need.have} · </span>
                  {need.buy > 0 ? <b className="text-bad-text">buy {need.buy}</b> : <span className="font-semibold text-ok-text">ok</span>}
                </span>
              </div>
            ))}
          </div>
        </section>
      ))}

      {result && gaps > 0 && (
        <section aria-label="Needs setting up">
          <div className={sectionTitle}>Needs setting up</div>
          <div className={card}>
            {result.unmatched.map((dish) => (
              <div key={dish} className={row}>
                <span>
                  <b>{dish}</b> <span className="text-muted">· Not on your menu</span>
                </span>
                <Link to="/menu" className={outlinedActionSmall}>Add to menu</Link>
              </div>
            ))}
            {result.noExtras.map((item) => (
              <div key={item.menuItemId} className={row}>
                <span>
                  <b>{item.name}</b> <span className="text-muted">· No extras set</span>
                </span>
                <Link to="/menu" search={{ item: item.menuItemId }} className={outlinedActionSmall}>Set up</Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {data && data.orders.length > 0 && (
        <section aria-label="Upcoming orders">
          <div className={sectionTitle}>Upcoming orders</div>
          <div className={card}>
            {data.orders.map((order) => (
              <button key={order.id} type="button" data-catering-order={order.orderRef || order.id} className={`${row} w-full text-left hover:bg-soft`} onClick={() => setOpenOrder(order.id)}>
                <span>
                  <b>{shortDay(order.deliveryDate)}</b>
                  <span className="text-muted">
                    {order.orderRef ? ` · #${order.orderRef}` : ""} · {order.lines.reduce((sum, line) => sum + line.qty, 0)} items
                  </span>
                </span>
                <Icon name="chev" size={18} />
              </button>
            ))}
          </div>
        </section>
      )}

      {data && openOrder && data.reports[openOrder] && (
        <OrderDialog
          order={data.orders.find((order) => order.id === openOrder)!}
          report={data.reports[openOrder]}
          onClose={() => setOpenOrder(null)}
          onDelete={() => remove(openOrder)}
        />
      )}
    </>
  );
}
