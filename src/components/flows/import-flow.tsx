import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Dialog } from "~/components/ui/dialog";
import { Icon } from "~/components/ui/icons";
import { Pill, Segmented, type PillTone } from "~/components/ui/controls";
import { useToast } from "~/components/ui/toast";
import { mainActionSmall, outlinedAction, outlinedActionSmall } from "~/components/ui-classes";
import { startListening, type Listener } from "~/features/count/infrastructure/listen";
import { heardText } from "./hear";
import type { ParsedMenuItem } from "~/features/menu/domain/parse-menu-text";
import type { RecipeMeasure } from "~/features/menu/domain/units";
import { menuDataServerFn, readMenuTextServerFn, saveMenuServerFn, type DraftMenuItem } from "~/server/menu";
import { DropZone, MicButton, PhotoButton, ReadingBar, TextButton } from "./parts";
import { LinkPicker, type PickableItem } from "./link-picker";
import type { FlowProps } from "./flow-host";

type MenuData = Awaited<ReturnType<typeof menuDataServerFn>>;

interface Ingredient {
  key: number;
  name: string;
  amount: string;
  measure: RecipeMeasure;
  stockItemId: number | null;
  linkedFrom: string | null;
}

interface Item {
  key: number;
  id: number | null;
  name: string;
  category: string;
  yieldValue: string;
  yieldUnit: "ml" | "L";
  sizes: { key: number; label: string; ml: number | null }[];
  ingredients: Ingredient[];
  open: boolean;
  manual: boolean;
  note: string;
}

const MEASURES: RecipeMeasure[] = ["g", "kg", "ml", "L", "each", "unit"];

let nextKey = 1;

function norm(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}

function findStock(stock: PickableItem[], name: string): PickableItem | null {
  const wanted = norm(name);
  return wanted ? (stock.find((item) => norm(item.name) === wanted || item.otherNames.some((other) => norm(other) === wanted)) ?? null) : null;
}

function blankIngredient(): Ingredient {
  return { key: nextKey++, name: "", amount: "", measure: "g", stockItemId: null, linkedFrom: null };
}

function blankItem(): Item {
  return { key: nextKey++, id: null, name: "", category: "", yieldValue: "", yieldUnit: "ml", sizes: [], ingredients: [blankIngredient()], open: true, manual: true, note: "Added by you. Add what goes in it." };
}

function fromParsed(parsed: ParsedMenuItem[], stock: PickableItem[]): Item[] {
  return parsed.map((entry) => ({
    key: nextKey++,
    id: null,
    name: entry.name,
    category: "",
    yieldValue: "",
    yieldUnit: "ml",
    sizes: [],
    ingredients: entry.ingredients.map((line) => ({ key: nextKey++, name: line.name, amount: line.amount === null ? "" : String(line.amount), measure: line.measure, stockItemId: findStock(stock, line.name)?.id ?? null, linkedFrom: null })),
    open: false,
    manual: false,
    note: "Check what we found, then confirm.",
  }));
}

/** The prototype's test menu: one batch drink. */
function testMenu(stock: PickableItem[]): Item[] {
  const lines: [string, string, RecipeMeasure][] = [
    ["Condensed milk", "1000", "g"],
    ["Carnation milk", "2", "unit"],
    ["Kopi powder", "2", "unit"],
  ];
  return [
    {
      key: nextKey++,
      id: null,
      name: "Kopi",
      category: "Beverages",
      yieldValue: "5",
      yieldUnit: "L",
      sizes: [{ key: nextKey++, label: "Cup", ml: 395 }],
      ingredients: lines.map(([name, amount, measure]) => ({ key: nextKey++, name, amount, measure, stockItemId: findStock(stock, name)?.id ?? null, linkedFrom: null })),
      open: false,
      manual: false,
      note: "Every ingredient is already in your stock.",
    },
  ];
}

function statusOf(item: Item, stock: PickableItem[]): { tone: PillTone; label: string } {
  if (item.manual) return { tone: "warn", label: "New" };
  const named = item.ingredients.filter((line) => line.name.trim());
  if (named.some((line) => line.amount === "")) return { tone: "bad", label: "Needs you" };
  if (named.some((line) => line.stockItemId === null && !findStock(stock, line.name))) return { tone: "warn", label: "New to stock" };
  return { tone: "ok", label: "Ready" };
}

export default function ImportFlow({ request, onClose, onDone }: FlowProps) {
  const editing = request.editIds ?? null;
  const [data, setData] = useState<MenuData | null>(null);
  const [step, setStep] = useState<"pick" | "reading" | "draft">(request.key === "menu-add" || editing ? "draft" : "pick");
  const [tab, setTab] = useState<"upload" | "say" | "paste">("upload");
  const [source, setSource] = useState("");
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [words, setWords] = useState("");
  const speech = useRef<Listener | null>(null);
  const starting = useRef(false);
  // Stop listening if the dialog closes mid-sentence.
  useEffect(() => () => void speech.current?.stop(), []);
  const [items, setItems] = useState<Item[]>(() => (request.key === "menu-add" ? [blankItem()] : []));
  const [onlyNeeds, setOnlyNeeds] = useState(false);
  const [newCategories, setNewCategories] = useState<string[]>([]);
  const [adding, setAdding] = useState<{ kind: "category" | "cup"; item: number; size?: number; name: string; ml: string } | null>(null);
  const [linking, setLinking] = useState<{ item: number; line: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    menuDataServerFn().then((loaded) => {
      setData(loaded);
      if (editing) {
        const chosen = loaded.catalog.filter((entry) => editing.includes(entry.id));
        setItems(
          chosen.map((entry) => ({
            key: nextKey++,
            id: entry.id,
            name: entry.name,
            category: entry.category ?? "",
            yieldValue: entry.yieldMl === null ? "" : entry.yieldMl >= 1000 ? String(entry.yieldMl / 1000) : String(entry.yieldMl),
            yieldUnit: entry.yieldMl !== null && entry.yieldMl >= 1000 ? "L" : "ml",
            sizes: entry.sizes.filter((size) => size.ml !== null || entry.sizes.length > 1).map((size) => ({ key: nextKey++, label: size.label, ml: size.ml })),
            ingredients: entry.ingredients.map((line) => ({ key: nextKey++, name: line.name, amount: String(line.amount), measure: line.measure, stockItemId: line.stockItemId, linkedFrom: null })),
            open: chosen.length === 1,
            manual: false,
            note: "Changes are saved when you press Save.",
          })),
        );
      }
    });
  }, []);

  if (!data) return null;
  const stock: PickableItem[] = data.stock;

  function read(name: string, parsed: Item[]) {
    setSource(name);
    setStep("reading");
    setTimeout(() => {
      setItems(parsed.length ? parsed : [blankItem()]);
      setStep("draft");
    }, 1500);
  }

  function readPhoto(file: File) {
    toast("Reading menu photos needs the AI key, which this app does not have yet. Add the items yourself.");
    read(file.name, [blankItem()]);
  }

  /** Claude reads the words (spoken or pasted) into menu items, matched to stock and menu names. */
  async function readWords(name: string, said: string) {
    setSource(name);
    setStep("reading");
    try {
      const { items: parsed, byAi } = await readMenuTextServerFn({ data: said });
      if (!byAi) toast("Read with simple word rules, as the AI couldn't be reached. Check each item.");
      setItems(parsed.length ? fromParsed(parsed, stock) : [blankItem()]);
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
      setItems([blankItem()]);
    }
    setStep("draft");
  }

  /** Mic button: the first tap starts listening; the next tap stops and reads what was said. */
  async function listen() {
    if (starting.current) return;
    if (listening) {
      const listener = speech.current;
      speech.current = null;
      setListening(false);
      if (!listener) return;
      setSource("Voice recording");
      setStep("reading");
      const said = await heardText(await listener.stop());
      if (said.trim()) await readWords("Voice recording", said);
      else {
        setStep("pick");
        toast("Didn't hear anything. Tap the mic and try again, or use Paste text.");
      }
      return;
    }
    starting.current = true;
    setWords("");
    const listener = await startListening({
      onWords: setWords,
      onError: (message) => {
        speech.current = null;
        setListening(false);
        toast(message);
      },
    });
    starting.current = false;
    if (!listener) {
      toast("Speech is not available in this browser. Use Paste text.");
      return;
    }
    speech.current = listener;
    setListening(true);
  }

  function updateItem(index: number, patch: Partial<Item>) {
    setItems((before) => before.map((item, at) => (at === index ? { ...item, ...patch } : item)));
  }

  function updateLine(index: number, line: number, patch: Partial<Ingredient>) {
    setItems((before) => before.map((item, at) => (at === index ? { ...item, ingredients: item.ingredients.map((entry, j) => (j === line ? { ...entry, ...patch } : entry)) } : item)));
  }

  const categories = [...new Set([...data.categories, ...newCategories, ...items.map((item) => item.category).filter(Boolean)])];
  const cups = [...new Map([...data.cups.map((cup) => [cup.name.toLowerCase(), { name: cup.name, ml: cup.ml }] as const), ...items.flatMap((item) => item.sizes).filter((size) => size.label && size.ml !== null).map((size) => [size.label.toLowerCase(), { name: size.label, ml: size.ml! }] as const)]).values()];

  async function save() {
    const payload: DraftMenuItem[] = items
      .filter((item) => item.name.trim())
      .map((item) => ({
        id: item.id,
        name: item.name.trim(),
        category: item.category || null,
        yieldMl: Number(item.yieldValue) > 0 ? Number(item.yieldValue) * (item.yieldUnit === "L" ? 1000 : 1) : null,
        sizes: item.sizes.filter((size) => size.label.trim()).map((size) => ({ label: size.label.trim(), ml: size.ml })),
        ingredients: item.ingredients
          .filter((line) => line.name.trim())
          .map((line) => ({ name: line.name.trim(), amount: Number(line.amount) || 0, measure: line.measure, stockItemId: line.stockItemId ?? findStock(stock, line.name)?.id ?? null, linkedFrom: line.linkedFrom })),
      }));
    if (payload.length === 0) return toast("Name at least one item.");
    setBusy(true);
    try {
      const { saved, newStock } = await saveMenuServerFn({ data: payload });
      if (editing) {
        toast(`${saved > 1 ? `${saved} recipes saved` : "Recipe saved"}${newStock ? ` · ${newStock} new item${newStock === 1 ? "" : "s"} added to stock` : ""}`);
        await onDone();
      } else {
        toast(`Added ${saved} item${saved === 1 ? "" : "s"} to the menu${newStock ? ` · ${newStock} new ingredient${newStock === 1 ? "" : "s"} added to stock (not counted yet)` : ""}`);
        await onDone();
        await navigate({ to: "/menu" });
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  if (step === "pick") {
    return (
      <Dialog
        title="Import menu"
        subtitle="Nothing joins the menu until you confirm the draft."
        onClose={onClose}
        footer={
          <div className="flex w-full flex-wrap justify-between gap-2.5">
            <button type="button" className={outlinedAction} onClick={() => { setItems([blankItem()]); setStep("draft"); }}>
              <Icon name="plus" size={16} />
              Add an item manually
            </button>
            <button type="button" className={outlinedAction} onClick={onClose}>Cancel</button>
          </div>
        }
      >
        <Segmented
          label="How to import"
          value={tab}
          onChange={setTab}
          options={[
            { value: "upload", label: "Photo or PDF" },
            { value: "say", label: "Say it" },
            { value: "paste", label: "Paste text" },
          ]}
        />
        {tab === "upload" && (
          <>
            <DropZone title="Drop your menu here" hint="Photo or PDF, with recipes if you have them" accept="image/*,application/pdf" onFile={readPhoto} />
            <div className="flex flex-wrap justify-between gap-2.5">
              <PhotoButton className={outlinedAction} onFile={readPhoto}>
                <Icon name="video" size={16} />
                Take photo
              </PhotoButton>
              <button type="button" className={outlinedActionSmall} onClick={() => read("test-menu.jpg", testMenu(stock))}>Load test menu (temporary)</button>
            </div>
          </>
        )}
        {tab === "say" && (
          <div className="rounded-2xl border border-line p-5 text-center">
            <MicButton on={listening} label={listening ? "Stop" : "Record"} onClick={() => void listen()} />
            <div className="font-semibold text-muted">{listening ? "Listening… tap to stop" : "Tap and name each drink, then what goes in it"}</div>
            {listening && words ? (
              <p className="mt-3 rounded-2xl bg-soft px-4 py-3 text-left text-[16px] text-ink" aria-live="polite" data-live-words>
                “{words}”
              </p>
            ) : (
              <div className="mt-2 text-hint text-muted">Like “Teh tarik: black tea eight grams, condensed milk thirty grams, fresh milk a hundred mil”.</div>
            )}
          </div>
        )}
        {tab === "paste" && (
          <>
            <label className="flex flex-col gap-1.5 text-label font-bold text-muted">
              Paste your menu or recipes
              <textarea
                className="rounded-xl border border-edge p-3 text-[15px] font-medium text-ink"
                rows={6}
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder={"Teh tarik: black tea 8 g, condensed milk 30 g, fresh milk 100 ml\nMilo dinosaur: Milo 30 g, fresh milk 200 ml"}
              />
            </label>
            <div className="flex justify-end">
              <button type="button" className={mainActionSmall} onClick={() => (text.trim() ? void readWords("Pasted text", text) : toast("Paste your menu first."))}>
                Read menu
              </button>
            </div>
          </>
        )}
      </Dialog>
    );
  }

  if (step === "reading") {
    return (
      <Dialog title="Reading menu…" subtitle={source || "Your menu"} onClose={onClose}>
        <div className="flex flex-col gap-2.5">
          <b>Finding drinks, food and what goes in them</b>
          <ReadingBar />
          <div className="text-hint text-muted">Matching each ingredient to your stock list.</div>
        </div>
      </Dialog>
    );
  }

  const named = items.filter((item) => item.name.trim()).length;
  const statuses = items.map((item) => statusOf(item, stock));
  const ready = statuses.filter((status) => status.tone === "ok").length;
  const needs = statuses.filter((status) => status.tone === "bad").length;
  const allOpen = items.every((item) => item.open);
  const fromSource = items.some((item) => !item.manual);
  const title = editing ? (items.length > 1 ? `Edit ${items.length} recipes` : "Edit recipe") : fromSource ? "Draft menu" : "Add menu items";
  const subtitle = editing
    ? items.length > 1
      ? "Open a drink to change its name, category or ingredients. Nothing changes until you save."
      : "Change the name, category or what goes in it. Nothing changes until you save."
    : `${fromSource ? "Check what we found, then confirm. " : "Name each item and what goes in it. "}Nothing joins the menu until you confirm.`;

  return (
    <>
      <Dialog
        title={title}
        subtitle={subtitle}
        onClose={onClose}
        wide
        footer={
          editing ? (
            <>
              <button type="button" className={outlinedAction} onClick={onClose}>Cancel</button>
              <button type="button" className={mainActionSmall} disabled={busy} onClick={save}>{items.length > 1 ? `Save ${items.length} recipes` : "Save recipe"}</button>
            </>
          ) : (
            <>
              <button type="button" className={outlinedAction} onClick={() => { setItems([]); setStep("pick"); }}>
                <Icon name="back" size={16} />
                Start again
              </button>
              <button type="button" className={mainActionSmall} disabled={busy || named === 0} onClick={save}>
                Add {named} item{named === 1 ? "" : "s"} to menu
              </button>
            </>
          )
        }
      >
        <div className="flex flex-wrap items-center gap-3.5 text-[13px]">
          {!editing && (
            <span className="text-muted">
              {items.length} item{items.length === 1 ? "" : "s"} · {ready} ready · {needs} need{needs === 1 ? "s" : ""} you
            </span>
          )}
          <span className="ml-auto flex gap-4">
            {!editing && <TextButton onClick={() => setOnlyNeeds(!onlyNeeds)}>{onlyNeeds ? "Show all" : "Only show needs you"}</TextButton>}
            <TextButton onClick={() => setItems((before) => before.map((item) => ({ ...item, open: !allOpen })))}>{allOpen ? "Collapse all" : "Expand all"}</TextButton>
          </span>
        </div>
        <div className="overflow-hidden rounded-2xl border border-line">
          {items.map((item, index) => {
            const status = statuses[index]!;
            if (onlyNeeds && status.tone !== "bad" && !item.manual) return null;
            const count = item.ingredients.filter((line) => line.name.trim()).length;
            const newOnes = item.ingredients.filter((line) => line.name.trim() && line.stockItemId === null && !findStock(stock, line.name)).length;
            return (
              <div key={item.key} className="border-b border-line last:border-b-0" data-draft-item>
                <div className="flex items-center gap-3 px-3 py-1.5 sm:px-4">
                  <button type="button" className="flex min-w-0 flex-1 items-center gap-2.5 py-2 text-left" aria-expanded={item.open} onClick={() => updateItem(index, { open: !item.open })}>
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-ink">{item.name || "Untitled item"}</b>
                      <span className="text-[13px] text-muted">
                        {item.category || "No category"} · {count} ingredient{count === 1 ? "" : "s"}
                        {newOnes ? ` · ${newOnes} new to stock` : ""}
                      </span>
                    </span>
                    {!editing && <Pill tone={status.tone}>{status.label}</Pill>}
                    <span className={`grid transition-transform ${item.open ? "rotate-90" : ""}`}><Icon name="chev" size={18} /></span>
                  </button>
                  {!editing && (
                    <TextButton danger label={`Delete ${item.name || "this item"}`} onClick={() => setItems((before) => { const next = before.filter((_, at) => at !== index); return next.length ? next : [blankItem()]; })}>
                      Delete
                    </TextButton>
                  )}
                </div>
                {item.open && (
                  <div className="flex flex-col gap-2.5 px-3.5 pb-4 sm:pl-[46px] sm:pr-4">
                    <div className="flex flex-wrap gap-2">
                      <input className="h-[34px] min-w-[160px] flex-1 rounded-lg border border-edge px-2.5 font-bold" value={item.name} placeholder="Item name" aria-label="Item name" autoFocus={item.manual && !item.name} onChange={(event) => updateItem(index, { name: event.target.value })} />
                      <select
                        className="h-[34px] min-w-[150px] rounded-lg border border-edge bg-white px-2.5"
                        aria-label="Category"
                        value={item.category}
                        onChange={(event) => (event.target.value === "__new" ? setAdding({ kind: "category", item: index, name: "", ml: "" }) : updateItem(index, { category: event.target.value }))}
                      >
                        <option value="">No category</option>
                        {categories.map((category) => <option key={category}>{category}</option>)}
                        <option value="__new">+ Add category…</option>
                      </select>
                    </div>
                    {adding?.kind === "category" && adding.item === index && (
                      <div className="flex gap-2">
                        <input className="h-[34px] flex-1 rounded-lg border border-edge px-2.5" placeholder="New category, e.g. Hot drinks" autoFocus value={adding.name} onChange={(event) => setAdding({ ...adding, name: event.target.value })} />
                        <button type="button" className={mainActionSmall} onClick={() => { const name = adding.name.trim(); if (name) { const existing = categories.find((c) => c.toLowerCase() === name.toLowerCase()); if (!existing) setNewCategories((b) => [...b, name]); updateItem(index, { category: existing ?? name }); } setAdding(null); }}>Add</button>
                        <button type="button" className={outlinedActionSmall} onClick={() => setAdding(null)}>Cancel</button>
                      </div>
                    )}
                    <div className="flex items-start gap-1.5 text-[12px] text-link">
                      <Icon name="spark" size={14} />
                      <span>{item.note}</span>
                    </div>
                    <div className="flex flex-col gap-2 rounded-xl border border-line bg-[#F7FBFE] p-3">
                      <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-muted">This recipe makes (optional)</div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input className="h-[34px] w-[110px] rounded-lg border border-edge px-2.5" type="number" min={0} step="any" inputMode="decimal" placeholder="e.g. 250" aria-label="Amount this recipe makes" value={item.yieldValue} onChange={(event) => updateItem(index, { yieldValue: event.target.value })} />
                        <select className="h-[34px] rounded-lg border border-edge bg-white px-2" aria-label="Unit" value={item.yieldUnit} onChange={(event) => updateItem(index, { yieldUnit: event.target.value as "ml" | "L" })}>
                          <option value="ml">ml</option>
                          <option value="L">L</option>
                        </select>
                        <span className="text-[12px] text-muted">one cup, or a whole batch like 5 L</span>
                      </div>
                      <div className="mt-1 text-[11px] font-bold uppercase tracking-[0.06em] text-muted">Sizes you sell</div>
                      {item.sizes.map((size, sizeIndex) => (
                        <div key={size.key} className="flex flex-wrap items-center gap-2">
                          <select
                            className="h-[34px] min-w-0 flex-1 rounded-lg border border-edge bg-white px-2.5"
                            aria-label="Size"
                            value={size.label}
                            onChange={(event) => {
                              if (event.target.value === "__new") return setAdding({ kind: "cup", item: index, size: sizeIndex, name: "", ml: "" });
                              const cup = cups.find((entry) => entry.name === event.target.value);
                              updateItem(index, { sizes: item.sizes.map((entry, at) => (at === sizeIndex ? { ...entry, label: cup?.name ?? "", ml: cup?.ml ?? null } : entry)) });
                            }}
                          >
                            <option value="">Choose a size</option>
                            {cups.map((cup) => <option key={cup.name} value={cup.name}>{cup.name} · {cup.ml} ml</option>)}
                            <option value="__new">+ Add new size…</option>
                          </select>
                          <button type="button" className="grid h-8 w-8 place-items-center text-bad-text" aria-label="Remove size" onClick={() => updateItem(index, { sizes: item.sizes.filter((_, at) => at !== sizeIndex) })}>
                            <Icon name="x" size={14} />
                          </button>
                          {adding?.kind === "cup" && adding.item === index && adding.size === sizeIndex && (
                            <div className="flex basis-full items-center gap-2">
                              <input className="h-[34px] min-w-0 flex-1 rounded-lg border border-edge px-2.5" placeholder="Name, e.g. Large" autoFocus value={adding.name} onChange={(event) => setAdding({ ...adding, name: event.target.value })} />
                              <input className="h-[34px] w-[84px] rounded-lg border border-edge px-2.5" type="number" min={0} step="any" inputMode="decimal" placeholder="ml" value={adding.ml} onChange={(event) => setAdding({ ...adding, ml: event.target.value })} />
                              <span className="text-muted">ml</span>
                              <button
                                type="button"
                                className={mainActionSmall}
                                onClick={() => {
                                  const name = adding.name.trim();
                                  const ml = Number(adding.ml);
                                  if (!name || !(ml > 0)) return toast("Add a name and the ml");
                                  const existing = cups.find((cup) => cup.name.toLowerCase() === name.toLowerCase());
                                  if (existing) toast(`${name} already exists, selected it`);
                                  updateItem(index, { sizes: item.sizes.map((entry, at) => (at === sizeIndex ? { ...entry, label: existing?.name ?? name, ml: existing?.ml ?? ml } : entry)) });
                                  setAdding(null);
                                }}
                              >
                                Add
                              </button>
                              <button type="button" className={outlinedActionSmall} onClick={() => setAdding(null)}>Cancel</button>
                            </div>
                          )}
                        </div>
                      ))}
                      <span className="self-start">
                        <TextButton onClick={() => updateItem(index, { sizes: [...item.sizes, { key: nextKey++, label: "", ml: null }] })}>+ Add size</TextButton>
                      </span>
                      <div className="text-[12px] text-link">
                        Sizes are shared, so pick one you already made or add a new one. Each size uses its share of the recipe: a 300 ml cup from a 250 ml recipe uses 1.2× of everything.
                      </div>
                    </div>
                    <div className="hidden grid-cols-[minmax(0,1fr)_76px_96px_auto] gap-2 text-[11px] font-bold uppercase tracking-[0.06em] text-muted sm:grid">
                      <span>Ingredient</span>
                      <span>Amount</span>
                      <span>Unit</span>
                      <span />
                    </div>
                    {item.ingredients.map((line, lineIndex) => {
                      const inStock = line.stockItemId !== null || findStock(stock, line.name) !== null;
                      const unitName = stock.find((entry) => entry.id === (line.stockItemId ?? findStock(stock, line.name)?.id))?.unit ?? "unit";
                      return (
                        <div key={line.key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2 border-line max-sm:[&+&]:border-t max-sm:[&+&]:pt-1.5 sm:grid-cols-[minmax(0,1fr)_76px_96px_auto]">
                          <input
                            className="col-span-3 h-[34px] min-w-0 rounded-lg border border-edge px-2.5 sm:col-span-1"
                            list="menu-stock-names"
                            value={line.name}
                            placeholder="Ingredient"
                            aria-label="Ingredient name"
                            onChange={(event) => updateLine(index, lineIndex, { name: event.target.value, stockItemId: findStock(stock, event.target.value)?.id ?? null, linkedFrom: null })}
                          />
                          <input
                            className={`h-[34px] min-w-0 rounded-lg border px-2.5 ${line.amount === "" ? "border-bad-text" : "border-edge"}`}
                            type="number"
                            min={0}
                            step="any"
                            placeholder="0"
                            aria-label={`Amount of ${line.name || "ingredient"}`}
                            value={line.amount}
                            onChange={(event) => updateLine(index, lineIndex, { amount: event.target.value })}
                          />
                          <select className="h-[34px] min-w-0 rounded-lg border border-edge bg-white px-2" aria-label={`Unit for ${line.name || "ingredient"}`} value={line.measure} onChange={(event) => updateLine(index, lineIndex, { measure: event.target.value as RecipeMeasure })}>
                            {MEASURES.map((measure) => <option key={measure} value={measure}>{measure === "unit" ? unitName : measure}</option>)}
                          </select>
                          <span className="flex items-center gap-1.5">
                            <Pill tone={inStock ? "ok" : "warn"}>{inStock ? "In stock" : "New item"}</Pill>
                            {line.name.trim() && !inStock && <TextButton onClick={() => setLinking({ item: index, line: lineIndex })}>Link</TextButton>}
                            {line.linkedFrom && (
                              <TextButton onClick={() => updateLine(index, lineIndex, { name: line.linkedFrom!, stockItemId: null, linkedFrom: null })}>Undo link</TextButton>
                            )}
                            <button type="button" className="grid h-8 w-8 place-items-center text-bad-text" aria-label="Remove ingredient" onClick={() => updateItem(index, { ingredients: item.ingredients.filter((_, at) => at !== lineIndex) })}>
                              <Icon name="x" size={14} />
                            </button>
                          </span>
                        </div>
                      );
                    })}
                    <div className="flex gap-4">
                      <TextButton onClick={() => updateItem(index, { ingredients: [...item.ingredients, blankIngredient()] })}>+ Add ingredient</TextButton>
                      {item.manual && !editing && (
                        <TextButton danger onClick={() => setItems((before) => { const next = before.filter((_, at) => at !== index); return next.length ? next : [blankItem()]; })}>
                          Remove item
                        </TextButton>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <datalist id="menu-stock-names">{stock.map((entry) => <option key={entry.id} value={entry.name} />)}</datalist>
        {!editing && (
          <span className="self-start">
            <TextButton onClick={() => setItems((before) => [...before, blankItem()])}>+ Add item</TextButton>
          </span>
        )}
        <p className="text-hint text-muted">{editing ? "New categories and units are saved when you press Save." : "New categories and units are only saved when you add the items."}</p>
      </Dialog>
      {linking && items[linking.item]?.ingredients[linking.line] && (
        <LinkPicker
          name={items[linking.item]!.ingredients[linking.line]!.name}
          items={stock}
          onClose={() => setLinking(null)}
          onPick={(picked) => {
            const line = items[linking.item]!.ingredients[linking.line]!;
            updateLine(linking.item, linking.line, { stockItemId: picked.id, linkedFrom: line.name.trim(), name: picked.name });
            setLinking(null);
            toast(`Linked “${line.name}” to ${picked.name}. Saved when you confirm. Tap Undo link to undo.`);
          }}
        />
      )}
    </>
  );
}
