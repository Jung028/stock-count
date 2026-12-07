import { expect, test } from "bun:test";
import { parseCateringReading } from "~/features/catering/infrastructure/ai-catering-reader";

test("reads JSON inside prose or code fences", () => {
  const text = 'Here it is:\n```json\n{"orderRef":"RIPPLSYD-RPPLG716551","date":"2026-12-08","lines":[{"dish":"Nasi Lemak (Individual Box)","qty":5}]}\n```';
  expect(parseCateringReading(text)).toEqual({
    orderRef: "RIPPLSYD-RPPLG716551",
    date: "2026-12-08",
    lines: [{ dish: "Nasi Lemak (Individual Box)", qty: 5 }],
  });
});

test("coerces string qty and drops non-positive lines", () => {
  const text = '{"orderRef":"X","date":"2026-12-08","lines":[{"dish":"Laksa","qty":"5"},{"dish":"Fanta","qty":0},{"dish":" ","qty":2}]}';
  expect(parseCateringReading(text).lines).toEqual([{ dish: "Laksa", qty: 5 }]);
});

test("throws when date is missing or not YYYY-MM-DD", () => {
  expect(() => parseCateringReading('{"lines":[]}')).toThrow();
  expect(() => parseCateringReading('{"date":"08 Dec 26","lines":[]}')).toThrow();
});

test('orderRef defaults to ""', () => {
  expect(parseCateringReading('{"date":"2026-12-08","lines":[]}').orderRef).toBe("");
});
