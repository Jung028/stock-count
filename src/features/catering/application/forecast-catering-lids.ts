import { defaultContainers, defaultDishRules } from "../domain/default-rules";
import { forecastLids, suggestLidOrder } from "../domain/lid-forecast";
import type { CateringOrder, ContainerSpec, DishRule, LidCount, LidForecast, LidSuggestion } from "../domain/types";

/** C-007 */
export interface CateringOrderSource {
  listUpcoming(from: string): Promise<CateringOrder[]>;
}

/** U-005 */
export async function forecastCateringLids(input: {
  source: CateringOrderSource;
  today: string;
  stock: LidCount;
  bufferPct: number;
  rules?: DishRule[];
  containers?: ContainerSpec[];
}): Promise<{ forecast: LidForecast; suggestion: LidSuggestion }> {
  const orders = (await input.source.listUpcoming(input.today)).filter((o) => o.deliveryDate >= input.today);
  const forecast = forecastLids(orders, input.rules ?? defaultDishRules, input.containers ?? defaultContainers);
  return { forecast, suggestion: suggestLidOrder(forecast.totals, input.stock, input.bufferPct) };
}
