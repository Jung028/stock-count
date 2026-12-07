/**
 * Catering lids, as the Voice Stock Prototype works it out: packing items, a packing rule per dish and
 * order type, then what to pack each day and what to order after stock and spare.
 * Rule lines: unit (n per dish), head (1 per N people), band (by total pieces), extra (an option adds items).
 */

export type CateringSource = "platters" | "boxes" | "buffet";
export type PackGroup = "container" | "lid" | "cup" | "label";

export interface PackItem {
  id: string;
  name: string;
  group: PackGroup;
}

export type PackLine =
  | { kind: "unit"; item: string; n: number }
  | { kind: "head"; item: string; per: number }
  | { kind: "band"; group: string; perPiece: number; bands: [number, string][] }
  | { kind: "extra"; match: string; add: string[] };

export interface PackRule {
  source: CateringSource;
  label: string;
  lines: PackLine[];
  /** True until the manager confirms the rule. */
  guess: boolean;
  /** Options that need no packing of their own. */
  ignore: string[];
}

export type PackRules = Record<string, PackRule>;

export interface PackOrderLine {
  dish: string;
  qty: number;
  options: string[];
}

export interface PackOrder {
  id: string;
  source: CateringSource;
  deliveryDate: string;
  attendees: number | null;
  reference: string;
  lines: PackOrderLine[];
}

export const SOURCE_NAMES: Record<CateringSource, string> = { platters: "Platter order", boxes: "Individual boxes", buffet: "Buffet by headcount" };

export const PACK_ITEMS: PackItem[] = [
  ["E7", "E7 container", "container"], ["E7L", "E7 lid", "lid"], ["650", "650 container", "container"], ["650L", "650 lid", "lid"],
  ["E16", "E16 container", "container"], ["E16L", "E16 lid", "lid"], ["1050", "1050 container", "container"], ["1050L", "1050 lid", "lid"],
  ["TRAY", "Share tray", "container"], ["TRAYL", "Tray lid", "lid"], ["SHARE", "Sharing container", "container"], ["SHAREL", "Sharing lid", "lid"],
  ["BOX", "Meal box", "container"], ["BOXL", "Meal box lid", "lid"], ["BOWL", "Soup bowl", "container"], ["BOWLL", "Bowl lid", "lid"],
  ["DCUP", "Dressing cup", "cup"], ["DCUPL", "Dressing cup lid", "cup"], ["LABEL", "Label", "label"],
].map(([id, name, group]) => ({ id: id!, name: name!, group: group as PackGroup }));

export function packNorm(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function ruleKey(source: CateringSource, dish: string): string {
  return `${source}:${packNorm(dish)}`;
}

export function itemName(id: string): string {
  return PACK_ITEMS.find((item) => item.id === id)?.name ?? id;
}

const unit = (item: string, n = 1): PackLine => ({ kind: "unit", item, n });
const pair = (a: string, b: string): PackLine[] => [unit(a), unit(b)];

/** The prototype's starting rules. Every one is a guess until the manager confirms it. */
export function defaultPackRules(): PackRules {
  const rules: PackRules = {};
  const add = (source: CateringSource, key: string, label: string, lines: PackLine[], ignore: string[] = []) => {
    rules[`${source}:${key}`] = { source, label, lines, guess: true, ignore };
  };
  const boxed = (): PackLine[] => [...pair("BOX", "BOXL"), unit("LABEL"), { kind: "extra", match: "extra mixed veg", add: ["E16", "E16L"] }];
  const bowled = (): PackLine[] => [...pair("BOWL", "BOWLL"), unit("LABEL")];
  for (const key of ["plain roti", "chicken satay"]) add("platters", key, key.replace(/^./, (c) => c.toUpperCase()), []);
  for (const [key, label] of [
    ["tofu eggplant stir fry", "Tofu & eggplant stir fry"], ["beef rendang platter", "Beef rendang platter"], ["szechuan chicken", "Szechuan chicken"],
    ["mee goreng platter", "Mee goreng platter"], ["nasi goreng platter", "Nasi goreng platter"],
    ["ipoh char kway teow platter", "Ipoh char kway teow platter"], ["hainanese chicken whole", "Hainanese chicken whole"],
  ] as const) add("platters", key, label, pair("TRAY", "TRAYL"));
  add("platters", "rice", "Rice", pair("SHARE", "SHAREL"));
  add("platters", "spring roll", "Spring roll", [{ kind: "band", group: "chilli sauce", perPiece: 3, bands: [[30, "E7"], [60, "650"]] }]);
  const boxIgnore = ["chicken", "prawn", "seafood", "combination", "fried egg", "chicken leg", "hard boiled egg", "beef rendang"];
  for (const [key, label] of [
    ["chicken satay and rice", "Chicken satay and rice"], ["nasi goreng individual box", "Nasi goreng (individual box)"],
    ["beef rendang with rice individual box", "Beef rendang with rice (individual box)"], ["malaysian curry chicken", "Malaysian curry chicken"],
    ["hainanese chicken with rice individual box", "Hainanese chicken with rice (individual box)"], ["nasi lemak individual box", "Nasi lemak (individual box)"],
  ] as const) add("boxes", key, label, boxed(), boxIgnore);
  add("boxes", "japanese slaw salad", "Japanese slaw salad", [...pair("BOX", "BOXL"), unit("LABEL"), ...pair("DCUP", "DCUPL")], ["chicken"]);
  add("boxes", "laksa noodle soup", "Laksa noodle soup", bowled(), ["chicken"]);
  add("boxes", "mee goreng individual bowl", "Mee goreng (individual bowl)", bowled(), ["chicken"]);
  for (const [key, label] of [
    ["stir fried mixed vegetables", "Stir-fried mixed vegetables"], ["steamed rice", "Steamed rice"], ["ipoh char kway teow chicken", "Ipoh char kway teow chicken"],
    ["beef rendang", "Beef rendang"], ["ipoh char kway teow prawn", "Ipoh char kway teow prawn"],
  ] as const) add("buffet", key, label, [{ kind: "head", per: 10, item: "TRAY" }, { kind: "head", per: 10, item: "TRAYL" }]);
  add("buffet", "vegetarian spring roll", "Vegetarian spring roll", [{ kind: "band", group: "chilli sauce", perPiece: 1, bands: [[30, "E7"], [60, "650"]] }]);
  return rules;
}

/** A rule line in words, e.g. "2 × Meal box each". */
export function sayLine(line: PackLine): string {
  switch (line.kind) {
    case "unit":
      return `${line.n} × ${itemName(line.item)} each`;
    case "head":
      return `1 × ${itemName(line.item)} for every ${line.per} people`;
    case "extra":
      return `"${line.match}" adds ${line.add.map(itemName).join(" + ")}`;
    case "band":
      return `For ${line.group}: ${line.bands.map(([max, item]) => `up to ${max} pieces → ${itemName(item)}`).join(", ")}, more than that: check`;
  }
}

export interface PackDay {
  date: string;
  items: Record<string, number>;
}

export interface PackSuggestion {
  need: number;
  have: number;
  toOrder: number;
}

export interface PackingResult {
  days: PackDay[];
  suggestion: Record<string, PackSuggestion>;
  unknown: { source: CateringSource; dish: string; qty: number }[];
  check: string[];
  options: string[];
}

/** Monday to Sunday of the week that holds `today`, moved by `offset` weeks. */
export function packWeek(today: string, offset: number): { from: string; to: string } {
  const t = Date.parse(`${today}T00:00:00Z`);
  const dow = (new Date(t).getUTCDay() + 6) % 7;
  const from = t - dow * 86_400_000 + offset * 7 * 86_400_000;
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  return { from: iso(from), to: iso(from + 6 * 86_400_000) };
}

/** What to pack each day in the range, and what to order after stock and spare. Past days are never counted. */
export function calcPacking(input: {
  orders: PackOrder[];
  rules: PackRules;
  stock: Record<string, number>;
  sparePct: number;
  today: string;
  range: { from: string; to: string } | null;
}): PackingResult {
  const { rules, range } = input;
  const days = new Map<string, PackDay>();
  const totals: Record<string, number> = {};
  const unknown: PackingResult["unknown"] = [];
  const check = new Map<string, string>();
  const options = new Map<string, string>();
  const bump = (counts: Record<string, number>, id: string, n: number) => (counts[id] = (counts[id] ?? 0) + n);

  for (const order of input.orders) {
    if (order.deliveryDate < input.today || (range && (order.deliveryDate < range.from || order.deliveryDate > range.to))) continue;
    const day = days.get(order.deliveryDate) ?? { date: order.deliveryDate, items: {} };
    days.set(order.deliveryDate, day);
    const put = (id: string, n: number) => {
      bump(day.items, id, n);
      bump(totals, id, n);
    };
    const bands = new Map<string, { pieces: number; bands: [number, string][] }>();
    for (const line of order.lines) {
      const rule = rules[ruleKey(order.source, line.dish)];
      if (!rule) {
        unknown.push({ source: order.source, dish: line.dish, qty: line.qty });
        continue;
      }
      if (rule.guess || rule.lines.length === 0) check.set(ruleKey(order.source, line.dish), rule.label);
      for (const part of rule.lines) {
        if (part.kind === "unit") put(part.item, part.n * line.qty);
        else if (part.kind === "head") put(part.item, Math.ceil(line.qty / part.per));
        else if (part.kind === "band") {
          const band = bands.get(part.group) ?? { pieces: 0, bands: part.bands };
          band.pieces += line.qty * part.perPiece;
          bands.set(part.group, band);
        } else {
          for (const option of line.options) if (packNorm(option).includes(packNorm(part.match))) part.add.forEach((id) => put(id, line.qty));
        }
      }
      for (const option of line.options) {
        const norm = packNorm(option);
        if (!norm || rule.ignore.includes(norm) || rule.lines.some((part) => part.kind === "extra" && norm.includes(packNorm(part.match)))) continue;
        options.set(norm, option);
      }
    }
    for (const [group, band] of bands) {
      const hit = band.bands.find(([max]) => band.pieces <= max);
      if (hit) put(hit[1], 1);
      else check.set(`band:${group}`, `${group} over ${band.bands[band.bands.length - 1]![0]} pieces`);
    }
  }

  const suggestion: Record<string, PackSuggestion> = {};
  for (const id of new Set([...Object.keys(totals), ...Object.keys(input.stock)])) {
    const need = totals[id] ?? 0;
    const have = input.stock[id] ?? 0;
    suggestion[id] = { need, have, toOrder: Math.max(0, Math.ceil(need * (1 + input.sparePct / 100) - 1e-9) - have) };
  }
  return {
    days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)),
    suggestion,
    unknown,
    check: [...check.values()],
    options: [...options.values()],
  };
}

/** The prototype's three sample orders, all in the week after `today`. */
export function sampleOrder(source: CateringSource, today: string): Omit<PackOrder, "id"> {
  const monday = packWeek(today, 1).from;
  const day = (n: number) => new Date(Date.parse(`${monday}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
  const line = (dish: string, qty: number, options: string[] = []): PackOrderLine => ({ dish, qty, options });
  if (source === "platters") {
    return {
      source, deliveryDate: day(1), attendees: 65, reference: "Sample platter order",
      lines: [
        line("Plain Roti", 25), line("Tofu & Eggplant Stir Fry", 1), line("Rice", 2), line("Beef Rendang Platter", 2), line("Szechuan Chicken", 2),
        line("Chicken Satay", 6), line("Spring Roll", 4), line("Mee Goreng Platter", 1), line("Nasi Goreng Platter", 1),
        line("Ipoh Char Kway Teow Platter", 1), line("Hainanese Chicken Whole", 3),
      ],
    };
  }
  if (source === "boxes") {
    return {
      source, deliveryDate: day(2), attendees: 21, reference: "Sample boxed order",
      lines: [
        line("Beef Rendang with Rice (Individual Box)", 1), line("Chicken Satay and Rice", 1, ["Extra Mixed Veg"]), line("Chicken Satay and Rice", 2, ["Extra Mixed Veg"]),
        line("Chicken Satay and Rice", 1, ["Fried Egg"]), line("Hainanese Chicken with Rice (Individual Box)", 1, ["Chicken Leg", "Hard Boiled Egg"]),
        line("Japanese Slaw Salad", 3, ["Chicken"]), line("Laksa Noodle Soup", 1, ["Chicken"]), line("Malaysian Curry Chicken", 1),
        line("Malaysian Curry Chicken", 1, ["Extra Mixed Veg"]), line("Mee Goreng (Individual Bowl)", 1, ["Chicken"]), line("Nasi Goreng (Individual Box)", 2, ["Prawn"]),
        line("Nasi Goreng (Individual Box)", 1, ["Prawn", "1/2 Rice, 1/2 Veg"]), line("Nasi Goreng (Individual Box)", 1, ["Chicken"]),
        line("Nasi Goreng (Individual Box)", 1, ["Combination"]), line("Nasi Goreng (Individual Box)", 1, ["Seafood"]),
        line("Nasi Goreng (Individual Box)", 1, ["Combination", "1/2 Rice, 1/2 Veg"]), line("Nasi Lemak (Individual Box)", 1, ["Beef Rendang", "Extra Mixed Veg"]),
      ],
    };
  }
  return {
    source, deliveryDate: day(3), attendees: 20, reference: "Sample buffet docket",
    lines: [
      line("Stir-Fried Mixed Vegetables", 20), line("Steamed Rice", 20), line("Ipoh Char Kway Teow Chicken", 20), line("Beef Rendang", 20),
      line("Ipoh Char Kway Teow Prawn", 20), line("Vegetarian Spring Roll", 20),
    ],
  };
}
