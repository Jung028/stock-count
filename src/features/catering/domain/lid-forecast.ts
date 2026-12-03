import type {
  CateringOrder, ContainerSpec, Counts, DishRule, LidDay, LidForecast, OrderSuggestion, UnknownDish,
} from "./types";

/** Same normal form as DR-02: lower case, no punctuation, one space. */
export function normalName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** Returns the rule for a dish name, or null. Never guesses a close match (DR-10). */
export function matchDish(name: string, rules: DishRule[]): DishRule | null {
  const key = normalName(name);
  return rules.find((r) => r.key === key) ?? null;
}

const add = (c: Counts, k: string, n: number) => {
  c[k] = (c[k] ?? 0) + n;
};

export function forecastLids(orders: CateringOrder[], rules: DishRule[], containers: ContainerSpec[]): LidForecast {
  const lidOf = new Map(containers.map((c) => [c.code, c.lid]));
  const days = new Map<string, LidDay>();
  const unknown: UnknownDish[] = [];
  const check = new Map<string, string>();
  const totals = { lids: {} as Counts, containers: {} as Counts, foods: {} as Counts };

  for (const o of orders) {
    const day = days.get(o.deliveryDate) ?? { date: o.deliveryDate, lids: {}, containers: {}, foods: {} };
    days.set(o.deliveryDate, day);
    for (const line of o.lines) {
      const rule = matchDish(line.dish, rules);
      if (!rule) {
        unknown.push({ orderId: o.id, dish: line.dish, quantity: line.quantity });
        continue;
      }
      if (rule.confirm || rule.parts.length === 0) check.set(rule.key, line.dish);
      add(day.foods, rule.category, line.quantity);
      add(totals.foods, rule.category, line.quantity);
      for (const part of rule.parts) {
        const lid = lidOf.get(part.container);
        if (!lid) throw new Error(`Dish "${rule.label}" uses container ${part.container}, which has no lid type`);
        const n = line.quantity * part.per;
        add(day.lids, lid, n);
        add(day.containers, part.container, n);
        add(totals.lids, lid, n);
        add(totals.containers, part.container, n);
      }
    }
  }

  const sorted = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
  return { days: sorted, totals, unknown, needsCheck: [...check.values()] };
}

/** toOrder = max(0, ceil(need * (1 + buffer)) - onHand), like DR-37. Works for lids and containers. */
export function suggestOrder(need: Counts, onHand: Counts, bufferPct: number): OrderSuggestion {
  const out: OrderSuggestion = {};
  for (const k of new Set([...Object.keys(need), ...Object.keys(onHand)])) {
    const n = need[k] ?? 0;
    const have = onHand[k] ?? 0;
    out[k] = { need: n, onHand: have, toOrder: Math.max(0, Math.ceil(n * (1 + bufferPct / 100) - 1e-9) - have) };
  }
  return out;
}

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Monday to Sunday of the week that holds `today`, moved by `offset` weeks. */
export function weekRange(today: string, offset: number): { from: string; to: string } {
  const t = Date.parse(`${today}T00:00:00Z`);
  const dow = (new Date(t).getUTCDay() + 6) % 7;
  const from = t - dow * 86_400_000 + offset * 7 * 86_400_000;
  return { from: iso(from), to: iso(from + 6 * 86_400_000) };
}
