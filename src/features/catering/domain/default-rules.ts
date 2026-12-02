import type { ContainerSpec, DishRule } from "./types";

/** Starting lid sizes. 650 and E16 are guesses until Q-06 is answered. */
export const defaultContainers: ContainerSpec[] = [
  { code: "E7", lid: "small" },
  { code: "E16", lid: "small" },
  { code: "650", lid: "small" },
  { code: "1050", lid: "big" },
];

/** Starting dishes from the manager's notes. Rules marked confirm are open (Q-06). */
export const defaultDishRules: DishRule[] = [
  { key: "hainanese chicken", label: "Hainanese chicken", parts: [{ container: "650", per: 1 }, { container: "E7", per: 1 }], confirm: true },
  { key: "extra cc", label: "Extra CC", parts: [{ container: "E16", per: 1 }] },
  { key: "beef rendang", label: "Beef rendang", parts: [{ container: "E16", per: 1 }] },
  { key: "laksa", label: "Laksa", parts: [{ container: "1050", per: 1 }] },
  { key: "wonton", label: "Wonton", parts: [{ container: "1050", per: 1 }] },
  { key: "har mee", label: "Har mee", parts: [{ container: "1050", per: 1 }] },
  { key: "ipoh hor fun", label: "Ipoh hor fun", parts: [{ container: "1050", per: 1 }] },
  { key: "wat tan hor", label: "Wat tan hor", parts: [{ container: "1050", per: 1 }], confirm: true },
];
