import { sql } from "~/shared/infrastructure/db";
import type { SetupFacts } from "~/features/home/domain/setup-steps";

export async function setupFacts(): Promise<SetupFacts> {
  const [row] = await sql`
    select
      exists (select 1 from movements where kind = 'count') as counted,
      (exists (select 1 from movements where kind = 'delivery') or exists (select 1 from drafts where source = 'invoice' and status = 'confirmed')) as invoiced,
      exists (select 1 from menu_items) as menu,
      (exists (select 1 from order_marks) or exists (select 1 from orders)) as ordered
  `;
  return { counted: row.counted, invoiced: row.invoiced, menu: row.menu, ordered: row.ordered };
}
