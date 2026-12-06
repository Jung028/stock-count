import { sql } from "~/shared/infrastructure/db";
import type { NewSale, Sale } from "~/features/sales/domain/types";

interface SaleRow {
  id: string;
  menu_item_size_id: string;
  quantity: string;
  created_at: Date;
}

function toSale(row: SaleRow): Sale {
  return {
    id: row.id,
    menuItemSizeId: Number(row.menu_item_size_id),
    quantity: Number(row.quantity),
    createdAt: row.created_at,
  };
}

export async function recordSale(sale: NewSale): Promise<Sale> {
  const [row] = await sql`
    insert into sales (id, menu_item_size_id, quantity)
    values (${crypto.randomUUID()}, ${sale.menuItemSizeId}, ${sale.quantity})
    returning *
  `;
  return toSale(row);
}

export interface ItemSales {
  menuItemId: number;
  name: string;
  quantity: number;
}

export async function salesByItem(sinceDays: number): Promise<ItemSales[]> {
  const rows = await sql`
    select mi.id, mi.name, sum(s.quantity) as quantity
    from sales s
    join menu_item_sizes sz on sz.id = s.menu_item_size_id
    join menu_items mi on mi.id = sz.menu_item_id
    where s.created_at >= now() - make_interval(days => ${sinceDays})
    group by mi.id, mi.name
    order by sum(s.quantity) desc, mi.name
  `;
  return rows.map((row: { id: string; name: string; quantity: string }) => ({
    menuItemId: Number(row.id),
    name: row.name,
    quantity: Number(row.quantity),
  }));
}
