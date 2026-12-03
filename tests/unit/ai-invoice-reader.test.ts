import { describe, expect, test } from "bun:test";
import { parseInvoiceReading } from "~/features/count/infrastructure/ai-invoice-reader";

describe("parseInvoiceReading", () => {
  test("parses a valid reply into date and lines", () => {
    const reply =
      '{"date":"2026-09-15","lines":[{"name":"Original Spring Water 1.5 Ltr 12unit","quantity":2,"unit":"CTN"}]}';
    expect(parseInvoiceReading(reply)).toEqual({
      date: "2026-09-15",
      lines: [{ name: "Original Spring Water 1.5 Ltr 12unit", quantity: 2, unit: "CTN" }],
    });
  });

  test("throws a clear error when the reply has no JSON object", () => {
    expect(() => parseInvoiceReading("sorry, I can't read this image")).toThrow();
  });

  test('throws when the JSON is missing "lines"', () => {
    expect(() => parseInvoiceReading('{"date":"2026-09-15"}')).toThrow();
  });
});
