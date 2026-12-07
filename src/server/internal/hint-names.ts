import { list, listAliases } from "~/features/stock/infrastructure/stock-item-repository";
import { listCatalog } from "~/features/menu/infrastructure/menu-catalog-repository";

/** The names a person is likely to say: stock items and their other names, menu items and their catering names. */
export async function hintNames(): Promise<string[]> {
  const [stock, aliases, menu] = await Promise.all([list(), listAliases(), listCatalog()]);
  return [
    ...stock.map((item) => item.name),
    ...menu.map((item) => item.name),
    ...[...aliases.values()].flat(),
    ...menu.flatMap((item) => item.aliases),
  ];
}
