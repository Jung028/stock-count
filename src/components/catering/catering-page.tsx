import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Pill, inputClass } from "~/components/ui/controls";
import { Dialog } from "~/components/ui/dialog";
import { TextButton } from "~/components/flows/parts";
import { Icon } from "~/components/ui/icons";
import { useToast } from "~/components/ui/toast";
import { mainActionSmall, outlinedAction, outlinedActionSmall } from "~/components/ui-classes";
import { shortDay } from "~/features/orders/domain/delivery-schedule";
import { cateringNeeds, matchDish, type CateringLine, type CateringOrder } from "~/features/catering/domain/needs";
import { orderReport, toBuy, type OrderReport, type ReportMenuItem, type ReportRow, type ReportStock } from "~/features/catering/domain/report";
import { formatMl } from "~/features/menu/domain/units";
import {
  addCateringDishServerFn, cateringDataServerFn, deleteCateringOrderServerFn, readCateringPdfServerFn, saveCateringOrderServerFn, type CateringData,
} from "~/server/catering";
import { linkCateringNameServerFn } from "~/server/menu";

/** A dish on the order being checked. `typed` lines were added by hand, so their name can be edited. */
type ReviewLine = { dish: string; qty: number; typed: boolean };
type Review = { orderRef: string; date: string; lines: ReviewLine[] };

const card = "rounded-2xl border border-line bg-white";
const row = "flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3.5 last:border-b-0";
const sectionTitle = "mb-2 text-[12px] font-bold uppercase tracking-[0.14em] text-muted";

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the file"));
    reader.readAsDataURL(file);
  });
}

/** An amount in the row's measure: "4.5 kg", "750 ml", "3 bag", "30". */
function amount(value: number, r: ReportRow): string {
  const n = (x: number) => String(+x.toFixed(2));
  if (r.measure === "g") return value >= 1000 ? `${n(value / 1000)} kg` : `${n(value)} g`;
  if (r.measure === "ml") return formatMl(value);
  if (r.measure === "unit") return `${n(value)} ${r.unit}`;
  return n(value);
}

/** "650 lid × 30" for pieces, "Chicken thigh 4.5 kg" for weights and volumes. */
function usesText(r: ReportRow): string {
  return r.measure === "g" || r.measure === "ml" ? `${r.name} ${amount(r.need, r)}` : `${r.name} × ${amount(r.need, r)}`;
}

function StockLine({ r, extra }: { r: ReportRow; extra?: ReactNode }) {
  return (
    <div data-report-row={r.name} className={row}>
      <span className="font-semibold">{r.name}</span>
      <span className="text-[15px] tabular-nums">
        <span className="text-muted">need {amount(r.need, r)} · have {r.have === null ? "—" : amount(r.have, r)} · </span>
        {r.short === null ? <span className="text-muted">check</span> : r.short > 0 ? <b className="text-bad-text">buy {amount(r.short, r)}</b> : <span className="font-semibold text-ok-text">enough</span>}
        {extra}
      </span>
    </div>
  );
}

type DishActions = {
  menu: { id: number; name: string }[];
  onLink: (dish: string, menuItemId: number) => void;
  onAddToMenu: (dish: string) => void;
  setUpLink: boolean;
};

/** For a dish not on the menu: link its name to a menu item, or add it as a new one. */
function LinkOrAdd({ dish, actions }: { dish: string; actions: DishActions }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      {actions.menu.length > 0 && (
        <select
          aria-label={`Link ${dish} to a menu item`}
          className="h-11 max-w-[260px] min-w-0 rounded-xl border border-edge bg-white px-3 text-[15px] font-semibold"
          value=""
          onChange={(event) => event.target.value && actions.onLink(dish, Number(event.target.value))}
        >
          <option value="">Link to menu item…</option>
          {actions.menu.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>
      )}
      <button type="button" className={outlinedActionSmall} onClick={() => actions.onAddToMenu(dish)}>Add as new</button>
    </span>
  );
}

/** What one dish uses, shown under it when opened. */
function DishUses({ dish, report, menuItemId, actions }: { dish: string; report: OrderReport["dishes"][number]; menuItemId: number | null; actions: DishActions }) {
  if (report.status === "not-on-menu") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <span className="text-muted">Not on your menu</span>
        <LinkOrAdd dish={dish} actions={actions} />
      </div>
    );
  }
  if (report.status === "no-recipe") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <span className="text-muted">No recipe or extras yet</span>
        {actions.setUpLink && menuItemId !== null && <Link to="/menu" search={{ item: menuItemId }} className={outlinedActionSmall}>Set up</Link>}
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-1 pt-2 text-[15px]" aria-label={`${dish} uses`}>
      {report.rows.map((r) => (
        <li key={`${r.stockItemId}:${r.measure}`} className="flex gap-2 text-muted">
          <span aria-hidden>–</span>
          {usesText(r)}
        </li>
      ))}
    </ul>
  );
}

function Chevron({ open }: { open: boolean }) {
  return <Icon name="chev" size={18} className={`transition-transform ${open ? "rotate-90" : ""}`} />;
}

/** A saved order: its dishes, each opening to what it uses, then the order's total. */
function OrderDialog(props: { order: CateringOrder; report: OrderReport; actions: DishActions; onClose: () => void; onDelete: () => void }) {
  const { order, report, actions } = props;
  const [open, setOpen] = useState<number | null>(null);
  const total = [...report.ingredients, ...report.extras];
  return (
    <Dialog
      title={`${shortDay(order.deliveryDate)}${order.orderRef ? ` · #${order.orderRef}` : ""}`}
      subtitle={`${order.lines.reduce((sum, line) => sum + line.qty, 0)} items`}
      onClose={props.onClose}
      footer={<TextButton danger onClick={props.onDelete}>Delete order</TextButton>}
    >
      <div>
        <div className={sectionTitle}>Dishes</div>
        <div className={card}>
          {report.dishes.map((dish, index) => (
            <div key={index} className="border-b border-line px-4 py-3 last:border-b-0">
              <button type="button" aria-expanded={open === index} className="flex w-full items-center justify-between gap-3 text-left" onClick={() => setOpen(open === index ? null : index)}>
                <span className="font-semibold">
                  {dish.dish} × {dish.qty}
                </span>
                <span className="flex items-center gap-2">
                  {dish.status === "not-on-menu" && <Pill tone="warn">Not on menu</Pill>}
                  {dish.status === "no-recipe" && <Pill tone="warn">No recipe</Pill>}
                  <Chevron open={open === index} />
                </span>
              </button>
              {open === index && <DishUses dish={dish.dish} report={dish} menuItemId={order.lines[index]?.menuItemId ?? null} actions={actions} />}
            </div>
          ))}
        </div>
      </div>
      <div>
        <div className={sectionTitle}>Total for this order</div>
        <div className={card} aria-label="Total for this order">
          {total.length === 0 && <p className="px-4 py-3.5 text-muted">Set up the dishes' recipes or extras to see totals.</p>}
          {total.map((r) => (
            <StockLine key={`${r.stockItemId}:${r.measure}`} r={r} />
          ))}
        </div>
      </div>
    </Dialog>
  );
}

/** More › Catering: upload an order PDF and see what to buy before it is due. */
export function CateringPage({ header }: { header: (actions?: ReactNode) => ReactNode }) {
  const toast = useToast();
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);
  const [data, setData] = useState<CateringData | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [openLine, setOpenLine] = useState<number | null>(null);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [openOrder, setOpenOrder] = useState<string | null>(null);

  const reload = () => cateringDataServerFn().then(setData);
  useEffect(() => {
    void reload();
  }, []);

  const menu: ReportMenuItem[] = useMemo(() => data?.menu ?? [], [data]);
  const stock: ReportStock = useMemo(() => new Map(data?.stock ?? []), [data]);
  const buy = useMemo(() => (data ? toBuy(data.orders, menu, stock, data.today) : []), [data, menu, stock]);
  const setup = useMemo(() => (data ? cateringNeeds(data.orders, menu, new Map(), data.today) : null), [data, menu]);

  const reviewLines: CateringLine[] = (review?.lines ?? []).map((line) => ({ dish: line.dish, qty: line.qty, menuItemId: matchDish(line.dish, menu) }));
  const reviewReport = review ? orderReport({ id: "", orderRef: review.orderRef, deliveryDate: review.date, lines: reviewLines, createdAt: "" }, menu, stock) : null;

  async function upload(file: File) {
    setReading(true);
    setReadError("");
    setReview(null);
    try {
      const outcome = await readCateringPdfServerFn({ data: { file: await readAsDataUrl(file) } });
      if (outcome.kind === "error") setReadError(outcome.message);
      else setReview({ orderRef: outcome.orderRef, date: outcome.date, lines: outcome.lines.map((line) => ({ dish: line.dish, qty: line.qty, typed: false })) });
      setOpenLine(null);
    } catch (err) {
      setReadError(err instanceof Error ? err.message : String(err));
    } finally {
      setReading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function addManually() {
    setReadError("");
    setOpenLine(null);
    setReview({ orderRef: "", date: "", lines: [{ dish: "", qty: 1, typed: true }] });
  }

  function updateLine(index: number, patch: Partial<ReviewLine>) {
    setReview((before) => before && { ...before, lines: before.lines.map((line, at) => (at === index ? { ...line, ...patch } : line)) });
  }

  async function addToMenu(dish: string, openIt: boolean) {
    try {
      const id = await addCateringDishServerFn({ data: dish });
      if (openIt) {
        await navigate({ to: "/menu", search: { item: id } });
        return;
      }
      await reload();
      toast(`${dish} added to the menu`);
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    }
  }

  async function link(dish: string, menuItemId: number) {
    try {
      await linkCateringNameServerFn({ data: { menuItemId, name: dish } });
      await reload();
      toast(`${dish} linked to ${menu.find((item) => item.id === menuItemId)?.name ?? "the menu item"}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    }
  }

  async function save() {
    if (!review) return;
    setSaving(true);
    try {
      await saveCateringOrderServerFn({ data: { orderRef: review.orderRef, deliveryDate: review.date, lines: reviewLines } });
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

  const linkActions = { menu: menu.map(({ id, name }) => ({ id, name })), onLink: (dish: string, menuItemId: number) => void link(dish, menuItemId) };
  const upcoming = data?.orders.filter((order) => order.deliveryDate >= data.today) ?? [];
  const lastDate = upcoming.at(-1)?.deliveryDate;
  const shownOrder = data && openOrder ? data.orders.find((order) => order.id === openOrder) : undefined;

  return (
    <>
      {header(actions)}

      {readError && (
        <div className={`${card} ${row}`} role="alert">
          <span>{readError}</span>
          <button type="button" className={outlinedActionSmall} onClick={addManually}>Add manually</button>
        </div>
      )}

      {review && reviewReport && (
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
          <div className={card}>
            {review.lines.map((line, index) => {
              const dish = reviewReport.dishes[index]!;
              const open = openLine === index;
              return (
                <div key={index} data-review-line={line.dish} className="border-b border-line px-3 py-2.5 last:border-b-0">
                  <div className="flex items-center gap-2">
                    {line.typed ? (
                      <input aria-label="Dish" className={`${inputClass} flex-1`} value={line.dish} placeholder="Dish" onChange={(event) => updateLine(index, { dish: event.target.value })} />
                    ) : (
                      <span className="min-w-0 flex-1 font-semibold">{line.dish}</span>
                    )}
                    {dish.status !== "ok" && line.dish.trim() && <Pill tone="warn">{dish.status === "not-on-menu" ? "Not on menu" : "No recipe"}</Pill>}
                    <input aria-label="Qty" type="number" min={1} className="h-11 w-20 rounded-xl border border-edge bg-white px-3 text-[16px]" value={line.qty} onChange={(event) => updateLine(index, { qty: Number(event.target.value) })} />
                    <button type="button" aria-label={`What ${line.dish || "this dish"} uses`} aria-expanded={open} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-soft" onClick={() => setOpenLine(open ? null : index)}>
                      <Chevron open={open} />
                    </button>
                    <button
                      type="button"
                      aria-label="Remove dish"
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-soft"
                      onClick={() => {
                        setOpenLine(null);
                        setReview({ ...review, lines: review.lines.filter((_, at) => at !== index) });
                      }}
                    >
                      <Icon name="x" size={18} />
                    </button>
                  </div>
                  {open && line.dish.trim() && (
                    <DishUses dish={line.dish} report={dish} menuItemId={reviewLines[index]?.menuItemId ?? null} actions={{ ...linkActions, onAddToMenu: (name) => void addToMenu(name, false), setUpLink: false }} />
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={outlinedActionSmall} onClick={() => setReview({ ...review, lines: [...review.lines, { dish: "", qty: 1, typed: true }] })}>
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
          <span className="text-muted">Upload a catering order PDF to see what to buy.</span>
          <button type="button" className={outlinedActionSmall} onClick={addManually}>Add manually</button>
        </div>
      )}

      {buy.length > 0 && (
        <section aria-label="To buy">
          <div className={sectionTitle}>To buy{lastDate ? ` · for orders up to ${shortDay(lastDate)}` : ""}</div>
          <div className={card}>
            {buy.map((r) => (
              <StockLine key={`${r.stockItemId}:${r.measure}`} r={r} extra={<span className="text-muted"> · by {shortDay(r.by)}</span>} />
            ))}
          </div>
        </section>
      )}

      {setup && setup.unmatched.length + setup.noExtras.length > 0 && (
        <section aria-label="Needs setting up">
          <div className={sectionTitle}>Needs setting up</div>
          <div className={card}>
            {setup.unmatched.map((dish) => (
              <div key={dish} className={row}>
                <span>
                  <b>{dish}</b> <span className="text-muted">· Not on your menu</span>
                </span>
                <LinkOrAdd dish={dish} actions={{ ...linkActions, onAddToMenu: (name) => void addToMenu(name, true), setUpLink: true }} />
              </div>
            ))}
            {setup.noExtras.map((item) => (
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

      {shownOrder && (
        <OrderDialog
          order={shownOrder}
          report={orderReport(shownOrder, menu, stock)}
          actions={{ ...linkActions, onAddToMenu: (dish) => void addToMenu(dish, true), setUpLink: true }}
          onClose={() => setOpenOrder(null)}
          onDelete={() => remove(shownOrder.id)}
        />
      )}
    </>
  );
}
