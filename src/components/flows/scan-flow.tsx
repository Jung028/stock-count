import { useEffect, useReducer, useRef, type ReactNode } from "react";
import { Dialog } from "~/components/ui/dialog";
import { Icon } from "~/components/ui/icons";
import { Pill, type PillTone } from "~/components/ui/controls";
import { mainActionSmall, outlinedActionSmall } from "~/components/ui-classes";
import { ReadingBar } from "./parts";
import type { FlowProps } from "./flow-host";

// "Scan as you go": the prototype's draft design for T-016, ported as it is. Fake data; nothing is saved.

type LineType = "count" | "relationship" | "rule_upgrade" | "pack_size" | "invoice_line" | "need";

interface ScanLine {
  n: number;
  type: LineType;
  heard: string;
  sum: string;
  flags: string[];
  size?: { v: string; src: string; check?: boolean };
  need?: number;
  note?: string;
  fix?: string[][];
  waits?: number[];
  resolves?: number;
  tried?: string[][];
  web?: string[];
  ask?: string[];
  item?: string;
  field?: string;
  payload?: Record<string, unknown>;
  chunk?: string;
  from?: number;
  to?: number;
  status?: "removed" | "confirmed";
  closed?: boolean;
  ans?: string;
  look?: "searching" | "found";
}

interface ScanState {
  rec: 0 | 1 | 2 | 3;
  stage: "" | "wait" | "upload" | "read" | "merge";
  jobs: { t: string; st: "queued" | "reading" | "done" }[];
  lines: ScanLine[];
  off: boolean;
  stale: boolean;
  json: boolean;
  res: { n: number; key: string } | null;
  again: number;
  inv: boolean;
  open: Record<number, boolean>;
}

const BLOCK = ["type_unclear", "close_match", "estimate_unchecked", "dish_unresolved", "threshold_unconfirmed"];
const WORD: Record<string, string> = {
  type_unclear: "Type unclear", close_match: "Close match", estimate_unchecked: "Estimate, check it", dish_unresolved: "Dish not matched",
  threshold_unconfirmed: "Number to confirm", pack_missing: "Pack size missing", unit_missing: "Unit missing", photo_unclear: "Photo unclear",
};
const TYPE: Record<LineType, string> = { count: "Count", relationship: "Link", rule_upgrade: "Upgrade rule", pack_size: "Pack size", invoice_line: "Invoice line", need: "Need" };
const GROUP: Record<LineType, string> = { count: "counts", relationship: "rules", rule_upgrade: "rules", pack_size: "rules", invoice_line: "invoice", need: "needs" };
const TYPE_COLOUR: Record<LineType, string> = {
  count: "bg-[#DDF0FC]", relationship: "bg-[#E9E4FB]", rule_upgrade: "bg-[#E9E4FB]", pack_size: "bg-[#E9E4FB]", invoice_line: "bg-[#DDF3E4]", need: "bg-[#FFF1C2]",
};

function chunks(): { id: string; from: number; to: number; lines: ScanLine[] }[] {
  return [
    { id: "c1", from: 0, to: 10, lines: [
      { n: 101, type: "count", heard: "3 tins of condensed milk, 395 gram", sum: "Condensed milk · 3 tins", size: { v: "395 g", src: "you said it" }, flags: [], payload: { item: { item_id: "cm", match: "matched" }, count: { value: 3, unit: "tins", kind: "spoken", checked: true }, size: { text: "395g", status: "known" } } },
      { n: 102, type: "count", heard: "4 tins of Carnation milk", sum: "Carnation milk · 4 tins · which kind?", need: 1, flags: ["type_unclear"], fix: [["Condensed milk (Carnation)", "Condensed milk · 4 tins · Carnation", "395 g"], ["Evaporated milk (Carnation)", "Evaporated milk · 4 tins · Carnation", "410 g"]], payload: { item: { item_id: null, match: "unmatched", candidates: ["cm", "em"] }, count: { value: 4, unit: "tins", kind: "spoken", checked: true } } },
      { n: 103, type: "count", heard: "2 sambal", sum: "Sambal · 2 jars", size: { v: "200 g", src: "found on the web", check: true }, flags: ["photo_unclear"], note: "The frame was blurry. You can add a better photo later. This does not stop Confirm.", payload: { item: { item_id: "sm", match: "matched" }, count: { value: 2, unit: "jars", kind: "spoken", checked: true }, evidence: { photo_id: "f3", photo: "blurry" } } },
    ] },
    { id: "c2", from: 10, to: 22, lines: [
      { n: 201, type: "count", heard: "6 coconut milk", sum: "Coconut milk · 6 · close to Coconut cream", need: 1, flags: ["close_match"], note: "Never linked on a close match. Pick the item.", fix: [["It is Coconut cream", "Coconut cream · 6 tins", "400 ml"], ["It is a new item", "New item: Coconut milk · 6 tins", "400 ml"]], payload: { item: { item_id: null, match: "close", candidates: ["coconut_cream"] }, count: { value: 6, unit: "tins", kind: "spoken", checked: true } } },
      { n: 202, type: "count", heard: "2 packs of green tea", sum: "Green tea · 2 packs", need: 1, flags: ["unit_missing"], waits: [203], payload: { item: { item_id: "gt", match: "matched" }, count: { value: 2, unit: "packs", kind: "spoken", checked: true }, pack: { pieces_per_unit: null, status: "missing" } } },
      { n: 203, type: "need", heard: "amount in a pack of green tea is unknown", sum: "Need: how many grams in a pack of green tea?", flags: [], tried: [["invoice", "not listed"]], web: ["100", "100 g per pack", "supplier site, example data"], ask: ["Grams per pack", "", "g"], item: "gt", field: "pieces_per_unit" },
      { n: 204, type: "count", heard: "12 sleeves of lids", sum: "Lid 105 · 12 sleeves", flags: ["pack_missing"], waits: [205], note: "Pieces per sleeve unknown. You can still confirm the count.", payload: { item: { item_id: "lid_105", match: "matched" }, count: { value: 12, unit: "sleeves", kind: "spoken", checked: true }, pack: { pieces_per_unit: null, status: "missing" } } },
      { n: 205, type: "need", heard: "pieces per sleeve for lid 105 unknown", sum: "Need: how many lids in a sleeve?", flags: [], tried: [["invoice", "not listed"]], web: ["50", "50 per sleeve", "supplier site, example data"], ask: ["Pieces per sleeve", "", ""], item: "lid_105", field: "pieces_per_unit" },
      { n: 206, type: "count", heard: "(video only, no speech) clear containers", sum: "Clear containers · about 15 sleeves", flags: ["estimate_unchecked"], note: "Counted from the frames, so it is an estimate. Check it before Confirm.", fix: [["Yes, 15 is right", "Clear containers · 15 sleeves (checked)"], ["Change to 14", "Clear containers · 14 sleeves (checked)"]], payload: { item: { item_id: "cc", match: "matched" }, count: { value: 15, unit: "sleeves", kind: "estimate", checked: false } } },
    ] },
    { id: "c3", from: 22, to: 35, lines: [
      { n: 301, type: "relationship", heard: "every laksa takes one bowl and one lid", sum: "Laksa (catering): 1 bowl 16 oz + 1 lid 105 per dish", flags: [], payload: { dish: { dish_id: "laksa", match: "matched" }, channel: "catering", uses: [{ item: "bowl_16oz", rule: "per_unit", qty: 1 }, { item: "lid_105", rule: "per_unit", qty: 1 }] } },
      { n: 302, type: "rule_upgrade", heard: "if they add more than two extras, put it in the big tub", sum: "More than 2 extras: small tub becomes big tub", flags: ["threshold_unconfirmed"], note: "Does \"more than 2\" mean 3 or more, or 2 or more? (open question Q-08)", fix: [["3 or more", "Extras 3 or more: small tub becomes big tub"], ["2 or more", "Extras 2 or more: small tub becomes big tub"]], payload: { channel: "catering", when: { extras: "gt", n: 2 }, swap: { from: "tub_small", to: "tub_large" } } },
    ] },
  ];
}

function invoiceLines(): ScanLine[] {
  return [
    { n: 901, type: "invoice_line", heard: "CARNATION COND MILK 395G x6 $21.60", sum: "Stock · Condensed milk · 6 × $3.60", flags: [], payload: { class: "stock", item_id: "cm", qty: 6, unit_price: 3.6 } },
    { n: 902, type: "invoice_line", heard: "A4 COPY PAPER x2 $18.00", sum: "Expense · printing. Not stock.", flags: [], payload: { class: "expense", why: "printing" } },
    { n: 903, type: "invoice_line", heard: "LABEL PRINTING $45.00", sum: "Expense · label printing. Not stock.", flags: [], payload: { class: "expense", why: "label printing" } },
    { n: 904, type: "invoice_line", heard: "MISC SUPPLIES $32.00", sum: "Not sure if stock or expense", flags: ["type_unclear"], fix: [["It is stock", "Stock · supplies (match later)"], ["It is an expense", "Expense · supplies"]], payload: { class: "unsure" } },
  ];
}

function fresh(): ScanState {
  return { rec: 0, stage: "", jobs: [], lines: [], off: false, stale: false, json: false, res: null, again: 0, inv: false, open: {} };
}

const status = (line: ScanLine) => (line.closed ? "closed" : line.status ?? (line.flags.some((flag) => BLOCK.includes(flag)) ? "draft" : "ready"));
const blocks = (line: ScanLine) => line.flags.filter((flag) => BLOCK.includes(flag));
const live = (state: ScanState, group: string) => state.lines.filter((line) => GROUP[line.type] === group && line.status !== "removed" && line.status !== "confirmed" && !line.closed);
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

function savedFormat(line: ScanLine): string {
  const entry: Record<string, unknown> = {
    type: line.type,
    draft_id: line.type === "invoice_line" ? "inv9" : "7f3a",
    line_no: line.n,
    status: status(line) === "closed" ? "confirmed" : status(line),
    heard: line.heard,
    source: line.chunk ? { chunk_id: line.chunk, from_ms: (line.from ?? 0) * 1000, to_ms: (line.to ?? 0) * 1000 } : undefined,
    photo_id: line.type === "invoice_line" ? "p9" : undefined,
    flags: line.flags,
    waits_on: (line.waits ?? []).map((n) => `7f3a#${n}`),
    resolves: line.resolves ? `7f3a#${line.resolves}` : undefined,
    proposed: { summary: line.sum },
    confirmed_as: line.status === "confirmed" ? { summary: line.sum } : null,
  };
  if (line.type === "need") Object.assign(entry, { item: line.item, field: line.field, ways_to_find: ["invoice", "web", "ask"], tried: (line.tried ?? []).map((t) => ({ way: t[0], result: t[1] })), answer: line.closed ? line.ans : null });
  else Object.assign(entry, line.payload ?? {});
  return JSON.stringify(entry, null, 2);
}

function SmallChip({ children, on, onClick }: { children: ReactNode; on?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={`inline-flex min-h-9 items-center rounded-full border px-3.5 text-[14px] font-bold ${on ? "border-ink bg-ink text-white" : "border-edge bg-white text-ink hover:bg-soft"}`}>
      {children}
    </button>
  );
}

function Caption({ children }: { children: ReactNode }) {
  return <div className="mb-1.5 text-[12px] font-bold uppercase tracking-[0.14em] text-muted">{children}</div>;
}

const note = "text-[13px] text-muted";

export default function ScanFlow({ onClose }: FlowProps) {
  const state = useRef<ScanState>(fresh());
  const timers = useRef<number[]>([]);
  const [, render] = useReducer((n: number) => n + 1, 0);
  const s = state.current;

  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), []);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  function lookUp(line: ScanLine) {
    line.look = "searching";
    later(() => {
      line.look = "found";
      line.tried!.push(["web", `${line.web![1]} · ${line.web![2]}`]);
      line.ask![1] = line.web![0]!;
      render();
    }, 1800);
  }

  function go() {
    if (s.off) {
      s.stage = "wait";
      render();
      return;
    }
    s.rec = 2;
    s.stage = "upload";
    render();
    const all: ScanLine[] = [];
    chunks().forEach((chunk) => chunk.lines.forEach((line) => all.push({ ...line, chunk: chunk.id, from: chunk.from, to: chunk.to })));
    later(() => {
      if (s.off) {
        s.stage = "wait";
        render();
        return;
      }
      s.stage = "read";
      s.jobs = all.map((line) => ({ t: line.type === "need" ? `Question: ${line.sum.replace("Need: ", "")}` : line.sum.split(" · ")[0]!, st: "queued" }));
      render();
      s.jobs.forEach((job, k) => {
        const at = Math.floor(k / 3) * 750;
        later(() => { job.st = "reading"; render(); }, at);
        later(() => { job.st = "done"; render(); }, at + 800);
      });
      const end = Math.floor((all.length - 1) / 3) * 750 + 1000;
      later(() => {
        s.stage = "merge";
        render();
        later(() => {
          all.forEach((line) => {
            s.lines.push(line);
            if (line.type === "need" && line.web) lookUp(line);
          });
          s.rec = 3;
          s.stage = "";
          render();
        }, 700);
      }, end);
    }, 1400);
  }

  function act(action: string, line?: ScanLine, index?: number, value?: string) {
    switch (action) {
      case "rec": s.rec = 1; break;
      case "stop": s.rec = 2; go(); return;
      case "off": s.off = !s.off; if (!s.off && s.stage === "wait") go(); break;
      case "stale": s.stale = true; break;
      case "fresh": s.stale = false; break;
      case "json": s.json = !s.json; break;
      case "js": s.open[line!.n] = !s.open[line!.n]; break;
      case "reset": timers.current.forEach((timer) => window.clearTimeout(timer)); state.current = fresh(); break;
      case "invoice": s.inv = true; s.lines.push(...invoiceLines()); break;
      case "fix": {
        const fix = line!.fix![index!]!;
        line!.sum = fix[1]!;
        if (fix[2]) line!.size = { v: fix[2], src: fix[0]!.startsWith("It is") ? "from the stock list" : "read from the tin label" };
        line!.flags = line!.flags.filter((flag) => !BLOCK.includes(flag));
        const payload = line!.payload as { count?: { kind: string; checked: boolean }; class?: string } | undefined;
        if (payload?.count?.kind === "estimate") payload.count.checked = true;
        if (payload?.class === "unsure") payload.class = index === 0 ? "stock" : "expense";
        break;
      }
      case "ok": line!.flags = line!.flags.filter((flag) => flag !== "photo_unclear"); line!.note = ""; break;
      case "sz": line!.size = { ...line!.size!, check: false, src: "you checked it" }; break;
      case "rm": line!.status = "removed"; s.lines.forEach((other) => other.waits && (other.waits = other.waits.filter((w) => w !== line!.n))); break;
      case "ans": {
        const answer = value || line!.ask![1];
        if (!answer) return;
        line!.closed = true;
        line!.ans = answer;
        const n = 400 + s.lines.filter((other) => other.n >= 400 && other.n < 900).length + 1;
        const unit = line!.ask![2] ? ` ${line!.ask![2]}` : "";
        s.lines.push({
          n, type: "pack_size", heard: `asked: ${answer}${unit} (${line!.ask![0]!.toLowerCase()})`,
          sum: `${line!.item === "lid_105" ? "Lid 105" : "Green tea"} · ${answer}${line!.ask![2] ? unit : " per sleeve"}${line!.item === "lid_105" ? "" : " per pack"}`,
          flags: [], resolves: line!.n, chunk: "ask", from: 0, to: 0, payload: { item: line!.item, pieces_per_unit: Number(answer), origin: "asked" },
        });
        s.lines.forEach((other) => {
          if (other.waits?.includes(line!.n)) {
            other.waits = other.waits.filter((w) => w !== line!.n);
            other.flags = other.flags.filter((flag) => flag !== "pack_missing" && flag !== "unit_missing");
            if (line!.item === "gt") {
              other.sum = "Green tea · 2 packs";
              other.size = { v: `${answer} g`, src: "you confirmed it" };
            }
          }
        });
        break;
      }
      case "confirm": {
        const ready = live(s, "counts");
        if (!ready.length || ready.some((entry) => blocks(entry).length) || s.stale) return;
        ready.forEach((entry) => (entry.status = "confirmed"));
        s.res = { n: ready.length, key: `k-${Math.random().toString(36).slice(2, 8)}` };
        s.again = 0;
        break;
      }
      case "again": s.again++; break;
      case "rules": live(s, "rules").forEach((entry) => !blocks(entry).length && (entry.status = "confirmed")); break;
      case "invc": live(s, "invoice").forEach((entry) => (entry.status = "confirmed")); break;
    }
    render();
  }

  function statusPill(line: ScanLine) {
    const st = status(line);
    return st === "confirmed" ? <Pill tone="ok">Confirmed</Pill> : st === "closed" ? <Pill tone="ok">Answered</Pill> : st === "ready" ? <Pill tone="ok">Ready</Pill> : <Pill tone="warn">Draft</Pill>;
  }

  function Line({ line }: { line: ScanLine }) {
    const st = status(line);
    const done = st === "confirmed" || st === "closed";
    const source = line.chunk === "ask" ? "you answered it" : line.chunk ? `video ${clock(line.from ?? 0)} to ${clock(line.to ?? 0)}` : "from the invoice photo";
    const open = s.open[line.n];
    return (
      <div className={`flex flex-col gap-2 rounded-2xl border border-line px-4 py-3.5 ${st === "confirmed" ? "opacity-60" : ""}`} data-scan-line={line.n}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex h-[22px] items-center rounded-md px-2 text-[11px] font-bold uppercase tracking-[0.04em] ${TYPE_COLOUR[line.type]}`}>{TYPE[line.type]}</span>
            <code className={note}>{line.type}</code>
            <span className={note}>#{line.n} · {source}</span>
          </div>
          {statusPill(line)}
        </div>
        <div className="text-[14px] italic text-muted">“{line.heard}”</div>
        <b>{line.sum}</b>
        {line.type === "count" && (line.size || line.need) && (
          <div className="flex flex-wrap items-center gap-2">
            <span className={note}>Size of one:</span>
            {line.size ? (
              <>
                <b>{line.size.v}</b>
                <span className={note}>{line.size.src}</span>
                {line.size.check && (
                  <>
                    <Pill tone="warn">Check it</Pill>
                    <SmallChip onClick={() => act("sz", line)}>Looks right</SmallChip>
                  </>
                )}
              </>
            ) : (
              <Pill tone="warn">{line.waits?.length ? `Waiting on question #${line.waits.join(", #")}` : "Not known yet"}</Pill>
            )}
          </div>
        )}
        {line.flags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {line.flags.map((flag) => <Pill key={flag} tone={(BLOCK.includes(flag) ? "bad" : "warn") as PillTone}>{WORD[flag]}</Pill>)}
          </div>
        )}
        {line.note && <div className={note}>{line.note}</div>}
        {line.waits && line.waits.length > 0 && <span className={note}>Waiting on question #{line.waits.join(", #")}</span>}
        {!done && line.fix && blocks(line).length > 0 && (
          <div className="flex flex-wrap gap-2">
            {line.fix.map((fix, i) => <SmallChip key={i} onClick={() => act("fix", line, i)}>{fix[0]}</SmallChip>)}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {!done && line.type === "count" && line.flags.includes("photo_unclear") && <SmallChip onClick={() => act("ok", line)}>Accept this photo</SmallChip>}
          {!done && (
            <button type="button" className="min-h-9 px-3 text-[14px] font-bold text-bad-text underline" onClick={() => act("rm", line)}>Remove line</button>
          )}
          <button type="button" className={outlinedActionSmall} onClick={() => act("js", line)}>{open ? "Hide" : "Show"} saved format</button>
        </div>
        {(open || s.json) && <pre className="max-h-[220px] overflow-auto whitespace-pre rounded-[10px] bg-[#F4F7FA] px-3 py-2.5 font-mono text-[12px] leading-[1.45]">{savedFormat(line)}</pre>}
      </div>
    );
  }

  function Need({ line }: { line: ScanLine }) {
    const ask = line.ask!;
    return (
      <div className="flex flex-col gap-2 rounded-2xl border border-line px-4 py-3.5" data-scan-need={line.n}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex h-[22px] items-center rounded-md px-2 text-[11px] font-bold uppercase ${TYPE_COLOUR.need}`}>Need</span>
          <code className={note}>need</code>
          <span className={note}>#{line.n}</span>
        </div>
        <b>{line.sum}</b>
        <div className={note}>
          Tried: {(line.tried ?? []).map((t) => `${t[0]} → ${t[1]}`).join(" · ")}.{line.look === "found" ? "" : " Next: web, then ask you."}
        </div>
        {line.look === "searching" && (
          <div className="flex flex-col gap-1.5">
            <b className="text-[13px]">Searching the web for {line.item === "gt" ? "green tea pack size" : "lid 105 sleeve size"}…</b>
            <ReadingBar />
          </div>
        )}
        {line.look === "found" && (
          <div className={note}>
            <b>Filled in from the web:</b> {line.web![1]}, from a {line.web![2]}. It is only a proposal. Check it, change it if wrong, then confirm.
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <label className={note} htmlFor={`sca${line.n}`}>{ask[0]}</label>
          <input
            id={`sca${line.n}`}
            className="h-11 w-[110px] rounded-xl border border-edge text-center"
            inputMode="numeric"
            value={ask[1]}
            disabled={line.look === "searching"}
            onChange={(event) => { ask[1] = event.target.value; render(); }}
          />
          {ask[2] && <span>{ask[2]}</span>}
          <button type="button" className={mainActionSmall} disabled={line.look === "searching" || !ask[1]} onClick={() => act("ans", line, undefined, ask[1])}>
            {line.look === "found" ? "Looks right, save" : "Save answer"}
          </button>
        </div>
      </div>
    );
  }

  const counts = live(s, "counts");
  const flagged = counts.filter((line) => blocks(line).length);
  const rules = live(s, "rules");
  const rulesFlagged = rules.filter((line) => blocks(line).length);
  const needs = live(s, "needs");
  const invoice = live(s, "invoice");
  const busy = s.rec === 1 || s.rec === 2;
  const jobsDone = s.jobs.filter((job) => job.st === "done").length;
  const confirmedCounts = s.lines.filter((line) => GROUP[line.type] === "counts" && line.status === "confirmed");
  const ruleLines = s.lines.filter((line) => GROUP[line.type] === "rules" && line.status !== "removed");

  const step = (ok: boolean, now: boolean, title: string, sub?: string) => (
    <div className="flex items-center gap-2">
      <span>{ok ? <Pill tone="ok">Done</Pill> : now ? <Pill tone="warn">Now</Pill> : <Pill tone="neutral">Next</Pill>}</span>
      <div>
        <b className="text-[13px]">{title}</b>
        {sub && <div className={note}>{sub}</div>}
      </div>
    </div>
  );

  return (
    <Dialog
      title="Scan as you go"
      subtitle={<>Film the shelf and talk. Nothing changes stock until you confirm. <b>Draft design, fake data.</b></>}
      onClose={onClose}
      wide
    >
      {s.off && (
        <div className="rounded-2xl bg-warn-bg p-5 text-warn-text"><b>No signal.</b> Your draft is saved on this phone. The video waits and sends when you are back online.</div>
      )}
      {s.stale && (
        <div className="rounded-2xl bg-warn-bg p-5 text-warn-text">
          <b>Stock changed while you were counting.</b> Someone else edited stock. Check your lines, then continue.
          <div className="mt-1.5"><button type="button" className={outlinedActionSmall} onClick={() => act("fresh")}>I checked</button></div>
        </div>
      )}
      <div>
        <Caption>1 · Film</Caption>
        <div className="flex flex-col gap-2.5">
          {s.rec === 0 && <div className={note}>Tap Record, film one or two shelves while you talk, then tap Stop. You do not cut or name anything. The app does the rest.</div>}
          {s.rec === 1 && (
            <div className="rounded-2xl border border-line px-4 py-3.5">
              <span className={note}><b className="text-bad-text">● Recording…</b> Film the shelf and say what you see.</span>
            </div>
          )}
          {s.rec >= 2 && (
            <div className="flex flex-col gap-2 rounded-2xl border border-line px-4 py-3.5" data-scan-pipeline>
              {step(s.stage !== "upload" && s.stage !== "wait", s.stage === "upload" || s.stage === "wait", s.stage === "wait" ? "Waiting for signal. The video is saved on this phone." : "Upload the video", "Long videos are cut into parts behind the scenes, so a bad connection only retries one part. A short video is one part.")}
              {step(s.stage === "merge" || s.rec === 3, s.stage === "read", `Read each item at the same time (${jobsDone} of ${s.jobs.length || "…"})`, "Three jobs run at once. Each one finds the item, picks its best frame and makes its draft line.")}
              {s.jobs.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {s.jobs.map((job, i) => (
                    <Pill key={i} tone={job.st === "done" ? "ok" : job.st === "reading" ? "warn" : "neutral"}>{job.st === "done" ? "✓ " : job.st === "reading" ? "… " : ""}{job.t}</Pill>
                  ))}
                </div>
              )}
              {step(s.rec === 3, s.stage === "merge", "Combine into one draft", "Same tin seen twice? It is merged by item and shelf spot.")}
            </div>
          )}
        </div>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {s.rec === 0 && (
            <button type="button" className={mainActionSmall} onClick={() => act("rec")}>
              <Icon name="video" size={18} />
              Record the shelf (demo)
            </button>
          )}
          {s.rec === 1 && <button type="button" className={mainActionSmall} onClick={() => act("stop")}>Stop and read</button>}
          <button type="button" className={outlinedActionSmall} disabled={s.inv} onClick={() => act("invoice")}>Read an invoice photo</button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className={note}>Try an edge case:</span>
        <SmallChip onClick={() => act("off")}>{s.off ? "Back online" : "Lose signal"}</SmallChip>
        <SmallChip onClick={() => act("stale")}>Stock changed meanwhile</SmallChip>
        <SmallChip on={s.json} onClick={() => act("json")}>Show saved format on every line</SmallChip>
        <SmallChip onClick={() => act("reset")}>Start over</SmallChip>
      </div>
      {needs.length > 0 && (
        <div>
          <Caption>2 · Questions (at most 3 at a time)</Caption>
          <div className="flex flex-col gap-2.5">{needs.slice(0, 3).map((line) => <Need key={line.n} line={line} />)}</div>
        </div>
      )}
      <div>
        <Caption>{needs.length ? "3" : "2"} · Counts · only these write stock</Caption>
        {counts.length + confirmedCounts.length ? (
          <div className="flex flex-col gap-2.5">{[...counts, ...confirmedCounts].map((line) => <Line key={line.n} line={line} />)}</div>
        ) : (
          <div className={note}>Count lines appear here when the video has been read.</div>
        )}
      </div>
      {ruleLines.length > 0 && (
        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <Caption>Rules and links · confirmed apart from counts</Caption>
            <button type="button" className={outlinedActionSmall} disabled={!rules.length || rulesFlagged.length > 0} onClick={() => act("rules")}>
              {rules.length ? (rulesFlagged.length ? `Fix ${rulesFlagged.length} flagged first` : `Confirm ${rules.length} rule${rules.length === 1 ? "" : "s"}`) : "Rules confirmed"}
            </button>
          </div>
          <div className="flex flex-col gap-2.5">{ruleLines.map((line) => <Line key={line.n} line={line} />)}</div>
          <div className={`${note} mt-1.5`}>Rules never touch stock.</div>
        </div>
      )}
      {s.inv && (
        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <Caption>Invoice · never writes stock</Caption>
            <button type="button" className={outlinedActionSmall} disabled={!invoice.length || invoice.some((line) => blocks(line).length > 0)} onClick={() => act("invc")}>
              {invoice.length ? (invoice.some((line) => blocks(line).length > 0) ? "Answer the unsure line first" : "Confirm invoice lines") : "Invoice confirmed"}
            </button>
          </div>
          <div className="flex flex-col gap-2.5">{s.lines.filter((line) => GROUP[line.type] === "invoice" && line.status !== "removed").map((line) => <Line key={line.n} line={line} />)}</div>
        </div>
      )}
      {s.res && (
        <div className="rounded-2xl bg-ok-bg px-4 py-3.5 text-ok-text" data-scan-result>
          <b>Saved in one step.</b> {s.res.n} count line{s.res.n === 1 ? "" : "s"} written to stock. Retry key <code>{s.res.key}</code>. If anything had failed, nothing would have changed.
          {s.again > 0 && <div className="mt-1.5"><b>Tapped again {s.again}×:</b> same retry key, so the saved result came back and nothing was added.</div>}
          <div className="mt-1.5"><button type="button" className={outlinedActionSmall} onClick={() => act("again")}>Tap Confirm again (demo)</button></div>
        </div>
      )}
      <div className="sticky -bottom-7 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-white pt-3">
        <div>
          <b>{counts.length} count line{counts.length === 1 ? "" : "s"} ready to write</b>
          <div className={note}>
            {flagged.length
              ? `${flagged.length} flagged line${flagged.length === 1 ? "" : "s"} must be fixed or removed first.`
              : s.stale
                ? "Check the stale warning first."
                : counts.length
                  ? "Rules, needs and invoice lines are not written here."
                  : s.res
                    ? "Stock count saved."
                    : "Record the shelf to start."}
          </div>
        </div>
        <button type="button" className={mainActionSmall} disabled={!counts.length || flagged.length > 0 || s.stale || busy} onClick={() => act("confirm")}>Confirm stock count</button>
      </div>
    </Dialog>
  );
}
