import type { ContainerSpec, DishRule } from "./types";

/** Starting container and lid types. Everything except E7, E16, 650 and 1050 is a guess (Q-06). */
export const defaultContainers: ContainerSpec[] = [
  { code: "E7", lid: "small" },
  { code: "E16", lid: "small" },
  { code: "650", lid: "small" },
  { code: "1050", lid: "big" },
  { code: "TRAY", label: "Share tray", lid: "tray" },
  { code: "SHARE", label: "Sharing container", lid: "share" },
];

const tray = [{ container: "TRAY", per: 1 }];

/** Starting dishes. Rules marked confirm are guesses until the manager says yes (Q-06). */
export const defaultDishRules: DishRule[] = [
  { key: "hainanese chicken", label: "Hainanese chicken", category: "other", parts: [{ container: "650", per: 1 }, { container: "E7", per: 1 }], confirm: true },
  { key: "extra cc", label: "Extra CC", category: "other", parts: [{ container: "E16", per: 1 }] },
  { key: "beef rendang", label: "Beef rendang", category: "other", parts: [{ container: "E16", per: 1 }] },
  { key: "laksa", label: "Laksa", category: "noodles", parts: [{ container: "1050", per: 1 }] },
  { key: "wonton", label: "Wonton", category: "noodles", parts: [{ container: "1050", per: 1 }] },
  { key: "har mee", label: "Har mee", category: "noodles", parts: [{ container: "1050", per: 1 }] },
  { key: "ipoh hor fun", label: "Ipoh hor fun", category: "noodles", parts: [{ container: "1050", per: 1 }] },
  { key: "wat tan hor", label: "Wat tan hor", category: "noodles", parts: [{ container: "1050", per: 1 }], confirm: true },
  // From the purchase order PO-119588-161 (shared lunch platters).
  { key: "plain roti", label: "Plain roti", category: "other", parts: [], confirm: true },
  { key: "tofu eggplant stir fry", label: "Tofu & eggplant stir fry", category: "other", parts: tray, confirm: true },
  { key: "rice", label: "Rice", category: "rice", parts: [{ container: "SHARE", per: 1 }], confirm: true },
  { key: "beef rendang platter", label: "Beef rendang platter", category: "other", parts: tray, confirm: true },
  { key: "szechuan chicken", label: "Szechuan chicken", category: "other", parts: tray, confirm: true },
  { key: "chicken satay", label: "Chicken satay", category: "other", parts: [], confirm: true },
  { key: "spring roll", label: "Spring roll", category: "other", parts: [], confirm: true },
  { key: "mee goreng platter", label: "Mee goreng platter", category: "noodles", parts: tray, confirm: true },
  { key: "nasi goreng platter", label: "Nasi goreng platter", category: "rice", parts: tray, confirm: true },
  { key: "ipoh char kway teow platter", label: "Ipoh char kway teow platter", category: "noodles", parts: tray, confirm: true },
  { key: "hainanese chicken whole", label: "Hainanese chicken whole", category: "other", parts: tray, confirm: true },
];
