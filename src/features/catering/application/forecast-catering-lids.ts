import { defaultContainers, defaultDishRules } from "../domain/default-rules";
import { forecastLids, suggestOrder } from "../domain/lid-forecast";
import type { CateringOrder, ContainerSpec, Counts, DishRule, LidForecast, OrderSuggestion } from "../domain/types";

/** C-007 */
export interface CateringOrderSource {
  listUpcoming(from: string): Promise<CateringOrder[]>;
}

/** U-005. Past days are never counted. With a range, only that range is. */
export async function forecastCateringLids(input: {
  source: CateringOrderSource;
  today: string;
  range?: { from: string; to: string };
  stock: { lids: Counts; containers: Counts };
  bufferPct: number;
  rules?: DishRule[];
  containers?: ContainerSpec[];
}): Promise<{ forecast: LidForecast; suggestion: { lids: OrderSuggestion; containers: OrderSuggestion } }> {
  const { range } = input;
  const orders = (await input.source.listUpcoming(input.today)).filter(
    (o) => o.deliveryDate >= input.today && (!range || (o.deliveryDate >= range.from && o.deliveryDate <= range.to)),
  );
  const forecast = forecastLids(orders, input.rules ?? defaultDishRules, input.containers ?? defaultContainers);
  return {
    forecast,
    suggestion: {
      lids: suggestOrder(forecast.totals.lids, input.stock.lids, input.bufferPct),
      containers: suggestOrder(forecast.totals.containers, input.stock.containers, input.bufferPct),
    },
  };
}
