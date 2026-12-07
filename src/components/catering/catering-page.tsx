import { useEffect, useRef, useState, type ReactNode } from "react";
import { Chip, Pill, inputClass } from "~/components/ui/controls";
import { Icon } from "~/components/ui/icons";
import { useToast } from "~/components/ui/toast";
import { mainAction, outlinedAction, outlinedActionSmall } from "~/components/ui-classes";
import { RoundButton, TextButton } from "~/components/flows/parts";
import {
  PACK_ITEMS, SOURCE_NAMES, calcPacking, itemName, packWeek, ruleKey, sampleOrder, sayLine,
  type CateringSource, type PackOrder, type PackOrderLine, type PackRules,
} from "~/features/catering/domain/packing";
import { shortDay } from "~/features/orders/domain/delivery-schedule";
import { sydneyToday } from "~/components/flows/delivery-days-dialog";
import {
  addCateringOrderServerFn, cateringDataServerFn, deleteCateringOrderServerFn, saveCateringRulesServerFn, setCateringStockServerFn,
} from "~/server/catering";

type Week = "this" | "next" | "all";
interface Draft extends Omit<PackOrder, "id" | "attendees"> {
  attendees: string;
  file: string;
}

const card = "rounded-2xl border border-line bg-white";
const hint = "text-[14px] text-muted";
const GROUPS = [["container", "Containers"], ["lid", "Lids"], ["cup", "Cups"], ["label", "Labels"]] as const;

function addDays(iso: string, n: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

function Section({ title, note }: { title: string; note?: string }) {
  return (
    <div>
      <b>{title}</b>
      {note && <div className={hint}>{note}</div>}
    </div>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2 border-b border-line px-4 py-3.5 last:border-b-0">{children}</div>;
}

/** More › Catering lids: the prototype's catering screen, saved to the database. */
export function CateringPage() {
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [data, setData] = useState<Awaited<ReturnType<typeof cateringDataServerFn>> | null>(null);
  const [week, setWeek] = useState<Week>("next");
  const [spare, setSpare] = useState(10);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [message, setMessage] = useState("");
  const [showRules, setShowRules] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const rulesEnd = useRef<HTMLDivElement>(null);

  const reload = () => cateringDataServerFn().then(setData);
  useEffect(() => {
    void reload();
  }, []);

  if (!data) return <p className="text-muted">Loading…</p>;
  const today = sydneyToday();
  const range = week === "all" ? null : packWeek(today, week === "next" ? 1 : 0);
  const result = calcPacking({ orders: data.orders, rules: data.rules, stock: data.stock, sparePct: spare, today, range });

  async function saveRules(rules: PackRules) {
    setData({ ...data!, rules });
    await saveCateringRulesServerFn({ data: rules });
  }

  async function setStock(item: string, qty: number) {
    const value = Math.max(0, Math.floor(qty));
    setData({ ...data!, stock: { ...data!.stock, [item]: value } });
    await setCateringStockServerFn({ data: { item, qty: value } });
  }

  function openRules(key?: string) {
    setShowRules(true);
    if (key) setEditing(key);
    setTimeout(() => rulesEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);
  }

  if (draft) return <ReviewDraft draft={draft} rules={data.rules} onChange={setDraft} onCancel={() => setDraft(null)} onSaved={async () => { setDraft(null); await reload(); toast("Order added"); }} />;

  const orderKeys = PACK_ITEMS.map((item) => item.id).filter((id) => result.suggestion[id] && (result.suggestion[id]!.need || result.suggestion[id]!.have));

  return (
    <div className="flex flex-col gap-4">
      <p className="-mt-1 text-muted">Add the catering orders. See what to pack and what to order.</p>
      <div className="flex flex-wrap gap-2">
        {([["this", "This week"], ["next", "Next week"], ["all", "All upcoming"]] as const).map(([value, label]) => (
          <Chip key={value} on={week === value} onClick={() => setWeek(value)}>
            {label}
          </Chip>
        ))}
      </div>
      <div className={`${hint} -mt-2`}>{range ? `${shortDay(range.from)} to ${shortDay(range.to)}` : "All upcoming days"}. Days already gone are not counted.</div>

      <div className="flex flex-col gap-2.5">
        <input
          ref={fileInput}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) setMessage("I could not read that PDF here. Try a sample below, or add the order by typing.");
          }}
        />
        <button type="button" className={mainAction} onClick={() => fileInput.current?.click()}>
          <Icon name="up" size={18} />
          Upload order PDF
        </button>
        {message && (
          <div role="status" className={hint}>
            {message}
          </div>
        )}
        <div className={hint}>Or try a sample of each kind of order:</div>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(SOURCE_NAMES) as CateringSource[]).map((source) => (
            <Chip key={source} on={false} ariaPressed={false} onClick={() => { const sample = sampleOrder(source, today); setDraft({ ...sample, attendees: String(sample.attendees ?? ""), file: "" }); }}>
              {SOURCE_NAMES[source]}
            </Chip>
          ))}
        </div>
        <button
          type="button"
          className={outlinedAction}
          onClick={() => setDraft({ source: "platters", reference: "", deliveryDate: addDays(today, 7), attendees: "", file: "", lines: [{ dish: "", qty: 1, options: [] }] })}
        >
          <Icon name="plus" size={18} />
          Add an order by typing
        </button>
      </div>

      {result.unknown.length > 0 && (
        <div className="rounded-2xl border-2 border-warn-text px-4 py-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <b>
                {result.unknown.length} dish{result.unknown.length === 1 ? "" : "es"} with no packing rule
              </b>
              <div className={hint}>Nothing counted for these.</div>
            </div>
            <Pill tone="warn">New item</Pill>
          </div>
          {result.unknown.map((dish, index) => (
            <div key={index} className="flex items-center justify-between gap-2 pt-2.5">
              <div>
                <b className="text-[15px]">
                  {dish.qty} × {dish.dish}
                </b>
                <div className={hint}>{SOURCE_NAMES[dish.source]}</div>
              </div>
              <TextButton
                onClick={async () => {
                  const key = ruleKey(dish.source, dish.dish);
                  if (!data.rules[key]) await saveRules({ ...data.rules, [key]: { source: dish.source, label: dish.dish, lines: [], guess: true, ignore: [] } });
                  openRules(key);
                }}
              >
                Set packing
              </TextButton>
            </div>
          ))}
        </div>
      )}

      {(result.check.length > 0 || result.options.length > 0) && (
        <div className="rounded-2xl border-2 border-warn-text px-4 py-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col">
              <b>Check these</b>
              {result.check.length > 0 && (
                <span className={hint}>
                  {result.check.length} dish{result.check.length === 1 ? "" : "es"} use a guess or have no packing set: {result.check.slice(0, 4).join(", ")}
                  {result.check.length > 4 ? ` and ${result.check.length - 4} more` : ""}.
                </span>
              )}
              {result.options.length > 0 && <span className={`${hint} mt-1.5`}>Options with no packing rule: {result.options.join(", ")}.</span>}
            </div>
            <Pill tone="warn">Check</Pill>
          </div>
          <TextButton onClick={() => openRules()}>Open packing rules</TextButton>
        </div>
      )}

      <Section title="What to order" note="Containers, lids, cups and labels, after stock and spare." />
      {orderKeys.length ? (
        <div className={card}>
          {GROUPS.map(([group, title]) => {
            const keys = orderKeys.filter((id) => PACK_ITEMS.find((item) => item.id === id)?.group === group);
            if (!keys.length) return null;
            return (
              <div key={group}>
                <div className="px-4 pt-4">
                  <b>{title}</b>
                </div>
                {keys.map((id) => {
                  const line = result.suggestion[id]!;
                  const name = itemName(id);
                  return (
                    <Row key={id}>
                      <div className="flex items-start justify-between gap-2" data-pack-item={id}>
                        <div>
                          <b>{name}</b>
                          <div className={hint}>
                            Need {line.need}
                            {line.need && spare ? ` + ${spare}% spare` : ""}
                          </div>
                        </div>
                        {line.need === 0 && !line.toOrder ? <Pill tone="ok">Not needed</Pill> : line.toOrder > 0 ? <Pill tone="warn">Order {line.toOrder}</Pill> : <Pill tone="ok">Enough</Pill>}
                      </div>
                      <div className="flex items-center gap-2">
                        <RoundButton icon="minus" size={18} label={`Fewer ${name} in stock`} onClick={() => setStock(id, line.have - 10)} />
                        <input
                          className={`${inputClass} w-20 text-center`}
                          inputMode="numeric"
                          aria-label={`${name} in stock`}
                          defaultValue={line.have}
                          key={line.have}
                          onBlur={(event) => setStock(id, Number(event.target.value) || 0)}
                        />
                        <RoundButton icon="plus" size={18} label={`More ${name} in stock`} onClick={() => setStock(id, line.have + 10)} />
                        <span className={hint}>in stock</span>
                      </div>
                    </Row>
                  );
                })}
              </div>
            );
          })}
          <Row>
            <b className="text-[15px]">Spare on top</b>
            <div className="flex flex-wrap gap-2">
              {[0, 10, 20].map((pct) => (
                <Chip key={pct} on={spare === pct} onClick={() => setSpare(pct)}>
                  {pct}%
                </Chip>
              ))}
            </div>
          </Row>
        </div>
      ) : (
        <div className={card}>
          <Row>
            <b>No catering orders in this time.</b>
            <span className={hint}>Add a sample order below, upload a PDF, or pick another week.</span>
          </Row>
        </div>
      )}

      {result.days.length > 0 && (
        <>
          <Section title="What to pack, by day" />
          <div className={card}>
            {result.days.map((day) => {
              const items = Object.keys(day.items).filter((id) => day.items[id]);
              return (
                <Row key={day.date}>
                  <b>{shortDay(day.date)}</b>
                  <span className={hint}>{items.map((id) => `${day.items[id]} × ${itemName(id)}`).join(" · ") || "Nothing to pack"}</span>
                </Row>
              );
            })}
          </div>
        </>
      )}

      {data.orders.length > 0 && (
        <>
          <Section title="Orders" />
          <div className={card}>
            {data.orders.map((order, index) => (
              <Row key={order.id}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <b>
                      {shortDay(order.deliveryDate)} · {SOURCE_NAMES[order.source]}
                    </b>
                    <div className={hint}>
                      {order.reference ? `${order.reference} · ` : ""}
                      {order.lines.length} line{order.lines.length === 1 ? "" : "s"}
                      {order.attendees ? ` · ${order.attendees} people` : ""}
                    </div>
                  </div>
                  <RoundButton icon="x" size={18}
                    label={`Remove order ${index + 1}`}
                    onClick={async () => {
                      await deleteCateringOrderServerFn({ data: order.id });
                      await reload();
                    }}
                   />
                </div>
              </Row>
            ))}
          </div>
        </>
      )}

      <div className="flex flex-col">
        <b className="text-[15px]">WhatsApp group</b>
        <span className={hint}>Not connected yet. Save the PDF from the group, then upload it here.</span>
      </div>
      <button type="button" className={`${outlinedActionSmall} self-start`} onClick={() => setShowRules(!showRules)}>
        {showRules ? "Hide" : "Edit"} packing items and rules
      </button>
      {showRules && <RulesEditor rules={data.rules} editing={editing} onEdit={setEditing} onChange={saveRules} />}
      <div ref={rulesEnd} />
    </div>
  );
}

function RulesEditor({ rules, editing, onEdit, onChange }: { rules: PackRules; editing: string | null; onEdit: (key: string | null) => void; onChange: (rules: PackRules) => void }) {
  const update = (key: string, change: (rule: PackRules[string]) => PackRules[string]) => onChange({ ...rules, [key]: change(rules[key]!) });
  const notes: Record<CateringSource, string> = {
    platters: "Amount = number of platters.",
    boxes: "Amount = number of boxes. Options can add items.",
    buffet: "Amount = number of people. Trays follow the headcount.",
  };
  return (
    <div className={card}>
      <Row>
        <b>Packing items</b>
        <span className={hint}>Everything you pack with and order. Lids are items too, so each dish says which lid it uses.</span>
        <div className="flex flex-wrap gap-2">
          {PACK_ITEMS.map((item) => (
            <Pill key={item.id} tone="ok">
              {item.name}
            </Pill>
          ))}
        </div>
      </Row>
      {(Object.keys(SOURCE_NAMES) as CateringSource[]).map((source) => (
        <Row key={source}>
          <b>{SOURCE_NAMES[source]} rules</b>
          <span className={hint}>{notes[source]}</span>
          {Object.keys(rules)
            .filter((key) => rules[key]!.source === source)
            .map((key) => {
              const rule = rules[key]!;
              const open = editing === key;
              return (
                <div key={key} className="border-t border-line pt-3" data-pack-rule={rule.label}>
                  <div className="flex items-center justify-between gap-2">
                    <b className="text-[16px]">{rule.label}</b>
                    <div className="flex items-center gap-2">
                      {rule.guess ? (
                        <Chip on={false} ariaPressed={false} onClick={() => update(key, (r) => ({ ...r, guess: false }))}>
                          Confirm
                        </Chip>
                      ) : (
                        <Pill tone="ok">OK</Pill>
                      )}
                      <TextButton onClick={() => onEdit(open ? null : key)}>{open ? "Done" : "Edit"}</TextButton>
                    </div>
                  </div>
                  <span className={hint}>{rule.lines.length ? rule.lines.map(sayLine).join(". ") : "No packing set yet."}</span>
                  {open && (
                    <div className="mt-2 flex flex-col gap-2.5">
                      {rule.lines.map((line, index) => (
                        <div key={index} className="flex items-center gap-2">
                          <span className={`${hint} flex-1`}>{sayLine(line)}</span>
                          {(line.kind === "unit" || line.kind === "head") && (
                            <>
                              <RoundButton icon="minus" size={16}
                                label={line.kind === "unit" ? "Fewer" : "Fewer people per item"}
                                onClick={() => update(key, (r) => ({ ...r, lines: r.lines.map((l, i) => (i !== index ? l : l.kind === "unit" ? { ...l, n: Math.max(1, l.n - 1) } : l.kind === "head" ? { ...l, per: Math.max(1, l.per - 1) } : l)) }))}
                               />
                              <b>{line.kind === "unit" ? line.n : line.per}</b>
                              <RoundButton icon="plus" size={16}
                                label={line.kind === "unit" ? "More" : "More people per item"}
                                onClick={() => update(key, (r) => ({ ...r, lines: r.lines.map((l, i) => (i !== index ? l : l.kind === "unit" ? { ...l, n: l.n + 1 } : l.kind === "head" ? { ...l, per: l.per + 1 } : l)) }))}
                               />
                            </>
                          )}
                          <RoundButton icon="x" size={16} label="Remove line" onClick={() => update(key, (r) => ({ ...r, lines: r.lines.filter((_, i) => i !== index) }))} />
                        </div>
                      ))}
                      <span className={hint}>Add one of these to each unit:</span>
                      <div className="flex flex-wrap gap-2">
                        {PACK_ITEMS.map((item) => (
                          <Chip key={item.id} on={false} ariaPressed={false} onClick={() => update(key, (r) => ({ ...r, lines: [...r.lines, { kind: "unit", item: item.id, n: 1 }] }))}>
                            {item.name}
                          </Chip>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
        </Row>
      ))}
      <Row>
        <span className={hint}>Combine rule (for example, two or more items go in a different container): not set up yet. Waiting for your answers.</span>
      </Row>
    </div>
  );
}

function ReviewDraft({ draft, rules, onChange, onCancel, onSaved }: { draft: Draft; rules: PackRules; onChange: (draft: Draft) => void; onCancel: () => void; onSaved: () => Promise<void> }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const ready = draft.lines.filter((line) => line.dish.trim() && line.qty > 0);
  const state = (line: PackOrderLine) => {
    if (!line.dish.trim()) return null;
    const rule = rules[ruleKey(draft.source, line.dish)];
    return !rule ? "new" : rule.guess || !rule.lines.length ? "check" : "ok";
  };
  const toCheck = ready.filter((line) => state(line) !== "ok").length;
  const setLine = (index: number, change: Partial<PackOrderLine>) => onChange({ ...draft, lines: draft.lines.map((line, i) => (i === index ? { ...line, ...change } : line)) });

  async function confirm() {
    setBusy(true);
    try {
      await addCateringOrderServerFn({
        data: { source: draft.source, deliveryDate: draft.deliveryDate, attendees: Number(draft.attendees) || null, reference: draft.reference, lines: ready },
      });
      await onSaved();
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="-mt-1 text-muted">
        {draft.file ? `Read from ${draft.file}. Check each line against the PDF.` : draft.reference.startsWith("Sample") ? "This is a sample, not a real order. Check the lines." : "Type the dishes and amounts from the order."}
      </p>
      <div className={`${card} flex flex-col gap-2.5 p-5`}>
        <b className={hint}>{SOURCE_NAMES[draft.source]}</b>
        <label className="flex flex-col gap-1.5 text-[14px] font-bold text-muted">
          Delivery day
          <input className={inputClass} type="date" value={draft.deliveryDate} onChange={(event) => onChange({ ...draft, deliveryDate: event.target.value })} />
        </label>
        <label className="flex flex-col gap-1.5 text-[14px] font-bold text-muted">
          People (if given)
          <input className={inputClass} inputMode="numeric" value={draft.attendees} onChange={(event) => onChange({ ...draft, attendees: event.target.value })} />
        </label>
      </div>
      <div className={card}>
        {draft.lines.map((line, index) => {
          const st = state(line);
          return (
            <Row key={index}>
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <input className={inputClass} value={line.dish} aria-label={`Dish ${index + 1}`} onChange={(event) => setLine(index, { dish: event.target.value })} />
                  {line.options.length > 0 && <span className={`${hint} mt-1 block`}>{line.options.join(", ")}</span>}
                </div>
                {st === "new" ? <Pill tone="warn">Not in list</Pill> : st === "check" ? <Pill tone="warn">Check</Pill> : st === "ok" ? <Pill tone="ok">Sure</Pill> : null}
                <RoundButton icon="x" size={18} label={`Remove line ${index + 1}`} onClick={() => onChange({ ...draft, lines: draft.lines.filter((_, i) => i !== index) })} />
              </div>
              <div className="flex items-center gap-2">
                <RoundButton icon="minus" size={18} label="Fewer" onClick={() => setLine(index, { qty: Math.max(0, line.qty - 1) })} />
                <input
                  className={`${inputClass} w-20 text-center`}
                  inputMode="numeric"
                  value={line.qty}
                  aria-label={`Amount ${index + 1}`}
                  onChange={(event) => setLine(index, { qty: Math.max(0, Number(event.target.value) || 0) })}
                />
                <RoundButton icon="plus" size={18} label="More" onClick={() => setLine(index, { qty: line.qty + 1 })} />
                <span className={hint}>ordered</span>
              </div>
            </Row>
          );
        })}
        <Row>
          <TextButton onClick={() => onChange({ ...draft, lines: [...draft.lines, { dish: "", qty: 1, options: [] }] })}>+ Add a line</TextButton>
        </Row>
      </div>
      <div className="flex flex-col gap-2.5">
        <button type="button" className={mainAction} disabled={busy || !ready.length || !draft.deliveryDate} onClick={confirm}>
          {ready.length ? `Confirm ${ready.length} line${ready.length === 1 ? "" : "s"}${toCheck ? ` (${toCheck} to check)` : ""}` : "Add a dish to confirm"}
        </button>
        <button type="button" className={outlinedAction} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
