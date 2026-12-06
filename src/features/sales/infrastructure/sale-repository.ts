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
