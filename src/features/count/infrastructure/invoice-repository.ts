import { sql } from "~/shared/infrastructure/db";

export interface InvoiceSummary {
  id: string;
  supplierName: string | null;
  invoiceNo: string | null;
  date: string | null;
  confirmedAt: Date;
  total: number;
  lineCount: number;
  hasFile: boolean;
}

export interface InvoiceAdd {
  itemName: string;
  unit: string;
  qty: number;
}

export async function setInvoiceHeader(id: string, header: { supplierName: string | null; invoiceNo: string | null; file: string | null }): Promise<void> {
  await sql`update drafts set supplier_name = ${header.supplierName}, invoice_no = ${header.invoiceNo}, file = ${header.file} where id = ${id}`;
}

export async function listInvoices(): Promise<InvoiceSummary[]> {
  const rows = await sql`
    select d.id, d.supplier_name, d.invoice_no, d.date, coalesce(d.confirmed_at, d.created_at) as confirmed_at,
      coalesce(sum(l.quantity * l.price) filter (where not l.skipped), 0) as total,
      count(l.id) filter (where not l.skipped)::int as line_count,
      d.file is not null as has_file
    from drafts d left join draft_lines l on l.draft_id = d.id
    where d.source = 'invoice' and d.status = 'confirmed' and d.deleted_at is null
    group by d.id
    order by confirmed_at desc`;
  return rows.map((row: { id: string; supplier_name: string | null; invoice_no: string | null; date: Date | null; confirmed_at: Date; total: string; line_count: number; has_file: boolean }) => ({
    id: row.id,
    supplierName: row.supplier_name,
    invoiceNo: row.invoice_no,
    date: row.date === null ? null : row.date.toISOString().slice(0, 10),
    confirmedAt: row.confirmed_at,
    total: Number(row.total),
    lineCount: row.line_count,
    hasFile: row.has_file,
  }));
}

export async function invoiceFile(id: string): Promise<string | null> {
  const [row] = await sql`select file from drafts where id = ${id}`;
  return row?.file ?? null;
}

/** What an invoice added to stock, per item. */
export async function invoiceAdds(id: string): Promise<InvoiceAdd[]> {
  const rows = await sql`
    select s.name, s.unit, sum(m.change) as qty
    from movements m join stock_items s on s.id = m.item_id
    where m.draft_id = ${id}
    group by s.id, s.name, s.unit
    order by s.name`;
  return rows.map((row: { name: string; unit: string; qty: string }) => ({ itemName: row.name, unit: row.unit, qty: Number(row.qty) }));
}

/** Deletes an invoice. With takeOut, what it added comes back off stock as corrections (the ledger is never edited). */
export async function deleteInvoice(id: string, takeOut: boolean): Promise<void> {
  await sql.begin(async (tx) => {
    if (takeOut) {
      await tx`
        insert into movements (item_id, change, kind)
        select item_id, -sum(change), 'correction' from movements where draft_id = ${id} group by item_id having sum(change) <> 0`;
    }
    await tx`update drafts set deleted_at = now() where id = ${id}`;
  });
}
