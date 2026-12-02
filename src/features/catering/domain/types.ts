export type LidSize = "small" | "big";

/** A container the cafe packs food in. Each one takes one lid. */
export interface ContainerSpec {
  code: string;
  lid: LidSize;
}

/** One dish and the containers one serving needs. Editable by the person. */
export interface DishRule {
  /** Normal-form name (lower case, no punctuation, one space). */
  key: string;
  label: string;
  parts: { container: string; per: number }[];
  /** True while the rule is a guess that the manager has not confirmed. */
  confirm?: boolean;
}

export interface CateringLine {
  dish: string;
  quantity: number;
}

export interface CateringOrder {
  id: string;
  client: string;
  /** YYYY-MM-DD */
  deliveryDate: string;
  lines: CateringLine[];
}

export interface LidCount {
  small: number;
  big: number;
}

export interface LidDay extends LidCount {
  date: string;
  containers: Record<string, number>;
}

export interface UnknownDish {
  orderId: string;
  dish: string;
  quantity: number;
}

export interface LidForecast {
  days: LidDay[];
  totals: LidCount;
  unknown: UnknownDish[];
}

export interface LidLineSuggestion {
  need: number;
  onHand: number;
  toOrder: number;
}

export interface LidSuggestion {
  small: LidLineSuggestion;
  big: LidLineSuggestion;
}
