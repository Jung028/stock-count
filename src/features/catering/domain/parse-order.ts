import type { CateringLine, ParsedOrder } from "./types";

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/** "qty $ unit tax% $ total", optionally after the dish name on the same row. */
const QTY = /^(?:(.*?)\s+)?(\d+)\s*\$\s*[\d,.]+\s+\d+%\s*\$\s*[\d,.]+$/;
const HEADER = /^Description\s+Qty\s+Unit\*?\s+Tax\s+Total$/i;

/**
 * Reads the text of a catering purchase order into a draft: who, when, and the lines.
 * A line is the first text line of an item block, followed later by "qty $ unit tax% $ total".
 * Nothing here saves anything. A person reviews the draft (US-20).
 */
export function parseOrderText(text: string): ParsedOrder {
  // Two or more spaces mean a gap between table columns, so keep them for the customer name.
  const raw = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out: ParsedOrder = { reference: "", client: "", deliveryDate: null, attendees: null, lines: [] };
  let buf: string[] = [];
  let inItems = false;
  let inline = false;

  for (const wide of raw) {
    const row = wide.replace(/\s+/g, " ");
    if (!inItems) {
      const ref = row.match(/^Reference #\s*(PO-[\w-]+)/i) ?? row.match(/Purchase Order #(PO-[\w-]+)/i);
      if (ref && !out.reference) out.reference = ref[1]!;
      const name = wide.match(/^Name:\s*(.+?)(?:\s{2,}|$)/i);
      if (name && !out.client) out.client = name[1]!;
      const when = row.match(/^Delivery date:\s*(?:[A-Za-z]+\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\s+(\d{4})/i);
      if (when) {
        const m = MONTHS.indexOf(when[2]!.toLowerCase());
        if (m >= 0) out.deliveryDate = `${when[3]}-${String(m + 1).padStart(2, "0")}-${when[1]!.padStart(2, "0")}`;
      }
      const att = row.match(/^Number of attendees:\s*(\d+)/i);
      if (att) out.attendees = Number(att[1]);
      if (HEADER.test(row)) inItems = true;
      continue;
    }
    if (/^Subtotal:/i.test(row)) break;
    if (HEADER.test(row) || /^Location:/i.test(row)) {
      buf = [];
      continue;
    }
    if (/^Purchase Order #/i.test(row) || /^\[page/i.test(row)) continue;
    const q = row.match(QTY);
    if (q && (q[1] || buf.length)) {
      // Name on the same row as the quantity, or on the first row of the block above it.
      if (q[1]) inline = true;
      const dish = (q[1] ?? buf[0]!).replace(/\s*\(\+\s*\$[\d.,]+\)\s*$/, "").trim();
      const line: CateringLine = { dish, quantity: Number(q[2]) };
      out.lines.push(line);
      buf = [];
      continue;
    }
    if (!inline) buf.push(row);
  }
  return out;
}
