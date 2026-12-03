/** A lid type is a short name such as small, big, tray or share. The person can add more. */
export type LidType = string;

/** A container the cafe packs food in. Each one takes one lid. */
export interface ContainerSpec {
  code: string;
  /** Plain name shown to the person. */
  label?: string;
  lid: LidType;
}

/** One dish and the containers one unit needs. Editable by the person. */
export interface DishRule {
  /** Normal-form name (lower case, no punctuation, one space). */
  key: string;
  label: string;
  /** Food type: rice, noodles or other. */
  category: string;
  /** Empty means "no container set yet": counted as a dish, but no containers. */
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

/** What `parseOrderText` finds in an order PDF's text. A draft only. */
export interface ParsedOrder {
  reference: string;
  client: string;
  deliveryDate: string | null;
  attendees: number | null;
  lines: CateringLine[];
}

export type Counts = Record<string, number>;

export interface LidDay {
  date: string;
  /** Lids needed, by lid type. */
  lids: Counts;
  /** Containers needed, by container code. */
  containers: Counts;
  /** Items ordered, by food type. */
  foods: Counts;
}

export interface UnknownDish {
  orderId: string;
  dish: string;
  quantity: number;
}

export interface LidForecast {
  days: LidDay[];
  totals: { lids: Counts; containers: Counts; foods: Counts };
  unknown: UnknownDish[];
  /** Dishes counted with no container set, or with a rule not yet confirmed. */
  needsCheck: string[];
}

export interface OrderLine {
  need: number;
  onHand: number;
  toOrder: number;
}

export type OrderSuggestion = Record<string, OrderLine>;
