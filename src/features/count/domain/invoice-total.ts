/** What an invoice comes to: each line's quantity times its price. */
export function invoiceTotal(lines: { quantity: number; price: number | null | undefined }[]): number {
  return Math.round(lines.reduce((sum, line) => sum + line.quantity * (line.price ?? 0), 0) * 100) / 100;
}
