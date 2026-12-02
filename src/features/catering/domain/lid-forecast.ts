import type {
  CateringOrder, ContainerSpec, DishRule, LidCount, LidDay, LidForecast, LidSuggestion, UnknownDish,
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

export function forecastLids(orders: CateringOrder[], rules: DishRule[], containers: ContainerSpec[]): LidForecast {
  const lidOf = new Map(containers.map((c) => [c.code, c.lid]));
  const days = new Map<string, LidDay>();
  const unknown: UnknownDish[] = [];

  for (const o of orders) {
    const day = days.get(o.deliveryDate) ?? { date: o.deliveryDate, small: 0, big: 0, containers: {} };
    days.set(o.deliveryDate, day);
    for (const line of o.lines) {
      const rule = matchDish(line.dish, rules);
      if (!rule) {
        unknown.push({ orderId: o.id, dish: line.dish, quantity: line.quantity });
        continue;
      }
      for (const part of rule.parts) {
        const lid = lidOf.get(part.container);
        if (!lid) throw new Error(`Dish "${rule.label}" uses container ${part.container}, which has no lid size`);
        const n = line.quantity * part.per;
        day[lid] += n;
        day.containers[part.container] = (day.containers[part.container] ?? 0) + n;
      }
    }
  }

  const sorted = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
  const totals = sorted.reduce<LidCount>((t, d) => ({ small: t.small + d.small, big: t.big + d.big }), { small: 0, big: 0 });
  return { days: sorted, totals, unknown };
}

/** toOrder = max(0, ceil(need * (1 + buffer)) - onHand), like DR-37. */
export function suggestLidOrder(need: LidCount, onHand: LidCount, bufferPct: number): LidSuggestion {
  const one = (n: number, have: number) => ({
    need: n,
    onHand: have,
    toOrder: Math.max(0, Math.ceil(n * (1 + bufferPct / 100) - 1e-9) - have),
  });
  return { small: one(need.small, onHand.small), big: one(need.big, onHand.big) };
}
