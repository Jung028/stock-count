import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Dialog } from "~/components/ui/dialog";
import { Icon } from "~/components/ui/icons";
import { Chip, Pill, type PillTone } from "~/components/ui/controls";
import { useToast } from "~/components/ui/toast";
import { BASE_UNITS } from "~/components/ui/unit-select";
import { mainActionSmall, outlinedAction, outlinedActionSmall } from "~/components/ui-classes";
import { startListening, type Listener } from "~/features/count/infrastructure/listen";
import { heardText } from "./hear";
import { confirmCountServerFn, draftFromRowsServerFn, parseCountServerFn, type ReviewedLine } from "~/server/count";
import { setPhotoServerFn, stockRowsServerFn, type StockRow } from "~/server/stock";
import { Alert, ChoiceCard, MicButton, PhotoButton, ProgressBar, RoundButton, TextButton } from "./parts";
import { LinkPicker } from "./link-picker";
import { grabFrame, shrinkImage } from "./photo";
import type { FlowProps } from "./flow-host";


interface Heard {
  name: string;
  quote: string;
  quantity: number;
  unit: string;
  item: StockRow | null;
  photo: string | null;
}

interface Row {
  key: number;
  name: string;
  quote: string;
  qty: number;
  unit: string;
  item: StockRow | null;
  /** Set when the person linked this name to an existing item; undone by "Undo link". */
  linkedFrom: string | null;
  tone: PillTone;
  label: string;
  action: "add" | "skip";
  photo: string | null;
  manual: boolean;
  editing: boolean;
  unitOpen: boolean;
}

function norm(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}

export function findItem(stock: StockRow[], name: string): StockRow | null {
  const wanted = norm(name);
  if (!wanted) return null;
  return stock.find((item) => norm(item.name) === wanted || item.otherNames.some((other) => norm(other) === wanted)) ?? null;
}

let nextKey = 1;

function blankRow(): Row {
  return { key: nextKey++, name: "", quote: "Added by you", qty: 1, unit: "each", item: null, linkedFrom: null, tone: "warn", label: "Added", action: "add", photo: null, manual: true, editing: false, unitOpen: false };
}

export default function CountFlow({ request, onClose, onDone }: FlowProps) {
  const manualStart = request.key === "count-manual";
  const [stage, setStage] = useState<"method" | "listen" | "review">(manualStart ? "review" : "method");
  const [mode, setMode] = useState<"audio" | "video">("audio");
  const [manual, setManual] = useState(manualStart);
  const [stock, setStock] = useState<StockRow[]>([]);
  const [listening, setListening] = useState(false);
  const [reading, setReading] = useState(false);
  const [words, setWords] = useState("");
  const speech = useRef<Listener | null>(null);
  const starting = useRef(false);
  const [heard, setHeard] = useState<Heard[]>([]);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>(() => (manualStart ? [blankRow()] : []));
  const [removed, setRemoved] = useState<{ index: number; row: Row } | null>(null);
  const [linking, setLinking] = useState<number | null>(null);
  const [newUnitFor, setNewUnitFor] = useState<number | null>(null);
  const [newUnit, setNewUnit] = useState("");
  const [stale, setStale] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    stockRowsServerFn().then(setStock, () => setStock([]));
  }, []);

  // The camera runs while the video method is showing.
  useEffect(() => {
    if (stage !== "listen" || mode !== "video" || !navigator.mediaDevices?.getUserMedia) return;
    let stream: MediaStream | null = null;
    let cancelled = false;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then(
      (media) => {
        if (cancelled) return media.getTracks().forEach((track) => track.stop());
        stream = media;
        if (video.current) video.current.srcObject = media;
      },
      () => {},
    );
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [stage, mode]);

  const units = [...new Set([...BASE_UNITS, ...stock.map((item) => item.unit)])];

  /** Mic button: the first tap starts listening; the next tap stops and reads what was said. */
  async function listen() {
    if (reading || starting.current) return;
    if (listening) {
      const listener = speech.current;
      speech.current = null;
      setListening(false);
      if (!listener) return;
      setReading(true);
      const said = await heardText(await listener.stop());
      if (said.trim()) await readWords(said);
      else {
        setReading(false);
        toast("Didn't hear anything. Tap the mic and try again, or type it in.");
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
      toast("Speech is not available in this browser. Use Type it in.");
      return;
    }
    speech.current = listener;
    setListening(true);
  }

  async function readWords(said: string) {
    setReading(true);
    try {
      const result = await parseCountServerFn({ data: said });
      setDraftId(result.draftId);
      const frame = mode === "video" ? grabFrame(video.current) : null;
      const lines = result.lines.map((line): Heard => {
        const item = stock.find((entry) => entry.id === line.stockItemId) ?? findItem(stock, line.name);
        const from = line.heard || `${line.name} ${line.quantity} ${line.unit}`;
        return { name: item?.name ?? line.name, quote: item ? `heard “${from}”` : `New item · heard “${from}”`, quantity: line.quantity, unit: line.unit, item, photo: frame };
      });
      if (lines.length === 0) toast("Didn't catch any items. Try “kopi powder, sixteen packs”.");
      setHeard((before) => [...before, ...lines]);
      setWords("");
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    } finally {
      setReading(false);
    }
  }

  // Stop listening if the dialog closes mid-sentence.
  useEffect(() => () => void speech.current?.stop(), []);

  function toReview() {
    setRows(
      heard.map((line) => ({
        key: nextKey++,
        name: line.name,
        quote: line.quote,
        qty: line.quantity,
        unit: line.item?.unit ?? (units.find((unit) => unit === line.unit || `${unit}s` === line.unit) ?? (line.unit || "each")),
        item: line.item,
        linkedFrom: null,
        tone: line.item ? "ok" : "bad",
        label: line.item ? "Matched" : "Needs you",
        action: "add",
        photo: line.photo,
        manual: false,
        editing: false,
        unitOpen: false,
      })),
    );
    setManual(false);
    setStage("review");
  }

  function update(index: number, patch: Partial<Row>) {
    setRows((before) => before.map((row, at) => (at === index ? { ...row, ...patch } : row)));
  }

  function rename(index: number, name: string) {
    const row = rows[index]!;
    const item = findItem(stock, name);
    const tone: PillTone = item ? "ok" : row.manual ? "warn" : row.tone === "bad" ? "bad" : "warn";
    const label = item ? (norm(item.name) === norm(name) ? "Matched" : "Linked") : row.manual ? "Added" : row.tone === "bad" ? "Needs you" : "New item";
    update(index, { name, item, tone, label, linkedFrom: null, unit: item ? item.unit : row.unit });
  }

  function link(index: number, item: StockRow) {
    const row = rows[index]!;
    const from = row.name.trim();
    const linked = from !== "" && norm(from) !== norm(item.name) && !item.otherNames.some((other) => norm(other) === norm(from));
    update(index, { item, linkedFrom: linked ? from : null, name: item.name, tone: "ok", label: linked ? "Linked" : "Matched", unit: item.unit, editing: false });
    setLinking(null);
    if (linked) toast(`Linked “${from}” to ${item.name}. Saved when you confirm. Tap Undo link to undo.`);
  }

  function undoLink(index: number) {
    const row = rows[index]!;
    if (row.linkedFrom === null) return;
    update(index, { name: row.linkedFrom, item: null, linkedFrom: null, tone: row.manual ? "warn" : "bad", label: row.manual ? "Added" : "Needs you" });
    toast("Link undone.");
  }

  function remove(index: number) {
    setRemoved({ index, row: rows[index]! });
    setRows((before) => before.filter((_, at) => at !== index));
  }

  function undoRemove() {
    if (!removed) return;
    setRows((before) => [...before.slice(0, removed.index), removed.row, ...before.slice(removed.index)]);
    setRemoved(null);
  }

  async function addPhoto(index: number, file: File) {
    try {
      update(index, { photo: await shrinkImage(file) });
      toast("Photo updated");
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    }
  }

  const counted = rows.filter((row) => row.action !== "skip" && (row.name.trim() !== "" || !row.manual));
  const ready = rows.filter((row) => row.tone !== "bad").length;

  async function confirm(force: boolean) {
    if (counted.length === 0) {
      toast("Add at least one item.");
      return;
    }
    setBusy(true);
    try {
      let id = draftId;
      if (id === null) id = (await draftFromRowsServerFn({ data: counted.map((row) => ({ name: row.name, quantity: row.qty })) })).id;
      const lines: ReviewedLine[] = rows.map((row) => ({
        name: row.item?.name ?? row.name.trim(),
        quantity: Math.max(0, row.qty),
        cartonSize: 1,
        stockItemId: row.item?.id ?? null,
        linkedFrom: row.linkedFrom,
        action: row.action === "skip" || (row.manual && row.name.trim() === "") ? "skip" : "keep",
        unit: row.unit,
      }));
      const outcome = await confirmCountServerFn({ data: { draftId: id, lines, force } });
      if (outcome.kind === "stale") {
        setStale(outcome.onHand.map((level) => `${outcome.names[level.itemId] ?? "An item"} is now ${level.qty}`).join(" · "));
        return;
      }
      if (outcome.kind === "problems") {
        toast("Some lines still need you. Link them, add them as new, or skip them.");
        return;
      }
      await Promise.all(
        rows.map((row, index) => {
          const itemId = outcome.itemIds[index];
          return row.photo && itemId ? setPhotoServerFn({ data: { id: itemId, photo: row.photo } }) : null;
        }),
      );
      toast(`Stock updated · ${counted.length} line${counted.length === 1 ? "" : "s"}`);
      await onDone();
      await navigate({ to: "/stock" });
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  if (stage === "method") {
    return (
      <Dialog title="Start counting" subtitle="How do you want to count this shelf?" onClose={onClose} footer={<button type="button" className={outlinedAction} onClick={onClose}>Cancel</button>}>
        <div className="grid gap-3">
          <ChoiceCard icon="mic" title="Audio" hint="Say what you see, like “kopi powder, sixteen packs”." onClick={() => { setMode("audio"); setStage("listen"); }} />
          <ChoiceCard icon="video" title="Video" hint="Film the shelf while you talk. The recording is kept so you can check it later." onClick={() => { setMode("video"); setStage("listen"); }} />
          <ChoiceCard icon="edit" title="Type it in" hint="Add or fix just one item, no recording needed." onClick={() => { setRows([blankRow()]); setManual(true); setDraftId(null); setStage("review"); }} />
        </div>
      </Dialog>
    );
  }

  if (stage === "listen") {
    const isVideo = mode === "video";
    return (
      <Dialog
        title={isVideo ? "Count with video" : "Count with audio"}
        subtitle={isVideo ? "Point the camera at the shelf and say what you see." : "Tap the mic and say what you see, like “kopi powder, sixteen packs”."}
        onClose={onClose}
      >
        {isVideo && (
          <div className="relative grid aspect-[16/10] place-items-center overflow-hidden rounded-2xl bg-[#101418] text-sky">
            <video ref={video} autoPlay muted playsInline className="absolute inset-0 h-full w-full object-cover" />
            <div className="pointer-events-none absolute inset-3.5 rounded-xl border-2 border-dashed border-sky/50" />
            <span className="absolute left-6 top-5 text-[12px] font-bold tracking-[0.08em] text-white">{listening ? <><span className="text-[#ff5a5a]">●</span> REC</> : "CAMERA READY"}</span>
          </div>
        )}
        <MicButton on={listening} icon={isVideo ? "video" : "mic"} label={listening ? "Stop" : isVideo ? "Record video" : "Record"} onClick={() => void listen()} />
        <p className="text-center font-semibold text-muted">
          {reading ? "Reading what you said…" : listening ? (isVideo ? "Recording… tap to stop" : "Listening… tap to stop") : isVideo ? "Tap to start filming" : "Tap to start"}
        </p>
        {(listening || reading) && words && (
          <p className="rounded-2xl bg-soft px-4 py-3 text-[16px] text-ink" aria-live="polite" data-live-words>
            “{words}”
          </p>
        )}
        {heard.length > 0 && (
          <div className="flex flex-col overflow-hidden rounded-2xl border border-line">
            {heard.map((line, index) => (
              <div key={index} className="flex items-center gap-3 border-b border-line px-4 py-3.5 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <b className="block text-ink">{line.name}</b>
                  <span className="text-hint text-muted">{line.quote}</span>
                </div>
                <b className="text-ink">{line.quantity}</b>
                <Pill tone={line.item ? "ok" : "bad"}>{line.item ? "Sure" : "Needs you"}</Pill>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2.5">
          <button type="button" className={outlinedAction} onClick={() => { setHeard([]); setStage("method"); }}>
            <Icon name="back" size={16} />
            Change method
          </button>
          <button type="button" className={mainActionSmall} disabled={heard.length === 0 || listening || reading} onClick={toReview}>
            Review {heard.length} lines
          </button>
        </div>
        <p className="text-center text-hint text-muted">Nothing changes your stock until you confirm.</p>
      </Dialog>
    );
  }

  return (
    <>
      <Dialog
        title={manual ? "Add stock" : "Review count"}
        subtitle={manual ? "Type each item and how many you have. Nothing changes until you confirm." : "Nothing changes until you confirm. Tap ✕ to remove a row."}
        onClose={onClose}
      >
        <ProgressBar done={ready} total={rows.length} />
        <div className="flex flex-col overflow-hidden rounded-2xl border border-line">
          {rows.map((row, index) => {
            const known = row.item !== null && !row.editing && row.name.trim() !== "";
            return (
              <div key={row.key} className="flex flex-col gap-2.5 border-b border-line px-4 py-3.5 last:border-b-0" data-review-row>
                <div className="flex items-center gap-2.5">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    {known ? (
                      <b className="text-[17px] leading-tight text-ink">{row.item!.name}</b>
                    ) : (
                      <input
                        className="h-10 w-full min-w-0 rounded-xl border border-edge px-3 text-[16px] font-bold text-ink"
                        value={row.name}
                        placeholder="Item name"
                        aria-label="Item name"
                        autoFocus={row.manual && row.name === ""}
                        onChange={(event) => rename(index, event.target.value)}
                        onBlur={() => row.item && update(index, { editing: false })}
                      />
                    )}
                    <span className="text-hint text-muted">{row.quote}</span>
                  </div>
                  <Pill tone={row.tone}>{row.label}</Pill>
                  {rows.length > 1 && <RoundButton icon="x" label={`Remove ${row.name || "row"}`} onClick={() => remove(index)} />}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <RoundButton icon="minus" label={`Less ${row.name}`} onClick={() => update(index, { qty: Math.max(0, row.qty - 1) })} />
                  <input
                    type="number"
                    min={0}
                    inputMode="decimal"
                    className="h-11 w-[84px] rounded-xl border border-edge px-1.5 text-center text-[18px] font-bold"
                    value={row.qty}
                    aria-label={`Quantity for ${row.name}`}
                    onChange={(event) => update(index, { qty: Math.max(0, Number(event.target.value) || 0) })}
                  />
                  <RoundButton icon="plus" label={`More ${row.name}`} onClick={() => update(index, { qty: row.qty + 1 })} />
                  {row.unitOpen ? (
                    <select
                      className="h-11 rounded-xl border border-edge bg-white px-2.5 font-semibold"
                      aria-label="Unit"
                      value={row.unit}
                      onChange={(event) => {
                        if (event.target.value === "__new") {
                          setNewUnitFor(index);
                          setNewUnit("");
                        } else update(index, { unit: event.target.value, unitOpen: false });
                      }}
                    >
                      {[...new Set([...units, row.unit])].map((unit) => (
                        <option key={unit}>{unit}</option>
                      ))}
                      <option value="__new">+ Create new unit…</option>
                    </select>
                  ) : (
                    <b className="ml-1.5 text-[17px] text-ink">{row.unit || "each"}</b>
                  )}
                </div>
                <div className="-my-1 flex flex-wrap items-center gap-x-4">
                  <PhotoButton className="inline-flex min-h-10 items-center gap-1.5 text-[14px] font-bold text-link hover:underline" onFile={(file) => addPhoto(index, file)}>
                    {row.photo ? <img src={row.photo} alt="" className="h-7 w-7 rounded-lg object-cover" /> : <Icon name="video" size={14} />}
                    {row.photo ? "Take new photo" : "Add photo"}
                  </PhotoButton>
                  {known && <TextButton onClick={() => update(index, { editing: true })}>Change item</TextButton>}
                  {!row.unitOpen && <TextButton onClick={() => update(index, { unitOpen: true })}>Change unit</TextButton>}
                  {row.name.trim() !== "" && row.item === null && (
                    <TextButton onClick={() => setLinking(index)}>
                      <Icon name="link" size={14} />
                      Link to existing item
                    </TextButton>
                  )}
                  {row.linkedFrom !== null && <TextButton onClick={() => undoLink(index)}>Undo link</TextButton>}
                </div>
                {newUnitFor === index && (
                  <div className="flex gap-2">
                    <input className="h-11 min-w-0 flex-1 rounded-xl border border-edge px-3" placeholder="New unit, e.g. sleeve" value={newUnit} onChange={(event) => setNewUnit(event.target.value)} autoFocus />
                    <button type="button" className={mainActionSmall} onClick={() => { if (newUnit.trim()) update(index, { unit: newUnit.trim().toLowerCase(), unitOpen: false }); setNewUnitFor(null); }}>Add</button>
                    <button type="button" className={outlinedActionSmall} onClick={() => setNewUnitFor(null)}>Cancel</button>
                  </div>
                )}
                {row.tone === "bad" && (
                  <div className="flex flex-wrap gap-2">
                    <Chip on={row.action !== "skip"} onClick={() => update(index, { action: "add" })}>Add as new item</Chip>
                    <Chip on={row.action === "skip"} onClick={() => update(index, { action: "skip" })}>Skip this line</Chip>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {removed && (
          <div className="flex items-center gap-2 rounded-2xl border border-line p-4">
            <span className="flex-1">Row removed</span>
            <button type="button" className={outlinedActionSmall} onClick={undoRemove}>Undo</button>
          </div>
        )}
        <button type="button" className={`${outlinedActionSmall} self-start`} onClick={() => setRows((before) => [...before, blankRow()])}>
          <Icon name="plus" size={14} />
          Add row
        </button>
        {stale && (
          <Alert>
            <b>Stock changed since you started.</b> {stale}. Confirm anyway to count over it.
            <div className="mt-2">
              <button type="button" className={outlinedActionSmall} onClick={() => { setStale(null); void confirm(true); }}>Confirm anyway</button>
            </div>
          </Alert>
        )}
        <div className="flex flex-wrap justify-end gap-2.5">
          {manual ? (
            <button type="button" className={outlinedAction} onClick={onClose}>Cancel</button>
          ) : (
            <button type="button" className={outlinedAction} onClick={() => setStage("listen")}>
              <Icon name="back" size={16} />
              Back
            </button>
          )}
          <button type="button" className={mainActionSmall} disabled={busy} onClick={() => confirm(false)}>
            Confirm {counted.length} line{counted.length === 1 ? "" : "s"}
          </button>
        </div>
      </Dialog>
      {linking !== null && rows[linking] && <LinkPicker name={rows[linking]!.name} items={stock} onPick={(item) => link(linking, item as StockRow)} onClose={() => setLinking(null)} />}
    </>
  );
}

