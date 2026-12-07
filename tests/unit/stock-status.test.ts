import { describe, expect, test } from "bun:test";
import { matchesSearch, stockStatus } from "~/features/stock/ui/stock-status";

const base = { qty: 10, thresholdQty: 5, daysLeft: 8, counted: true, onOrder: false };

describe("stockStatus", () => {
  test("never counted reads Not counted, in a neutral tone", () => {
    expect(stockStatus({ ...base, counted: false, qty: 0 })).toEqual({ tone: "neutral", label: "Not counted" });
  });
  test("on order wins over low", () => {
    expect(stockStatus({ ...base, qty: 2, onOrder: true })).toEqual({ tone: "ok", label: "On order" });
  });
  test("nothing left reads Out", () => {
    expect(stockStatus({ ...base, qty: 0 })).toEqual({ tone: "bad", label: "Out" });
  });
  test("under a day left reads Out soon", () => {
    expect(stockStatus({ ...base, qty: 2, daysLeft: 0.4 })).toEqual({ tone: "bad", label: "Out soon" });
  });
  test("under its level reads Low", () => {
    expect(stockStatus({ ...base, qty: 3 })).toEqual({ tone: "warn", label: "Low" });
  });
  test("lasting fewer days than the warning setting reads Low", () => {
    expect(stockStatus({ ...base, daysLeft: 2, warnDays: 3 })).toEqual({ tone: "warn", label: "Low" });
    expect(stockStatus({ ...base, daysLeft: 4, warnDays: 3 })).toEqual({ tone: "ok", label: "OK" });
  });
  test("otherwise OK", () => {
    expect(stockStatus(base)).toEqual({ tone: "ok", label: "OK" });
  });
});

describe("matchesSearch", () => {
  test("empty search matches everything", () => {
    expect(matchesSearch("", "Oat milk", [])).toBe(true);
  });
  test("matches the name or any other name, ignoring case and punctuation", () => {
    expect(matchesSearch("oat", "Oat milk", [])).toBe(true);
    expect(matchesSearch("mlk 1l", "Oat milk", ["OAT MLK 1L"])).toBe(true);
    expect(matchesSearch("beans", "Oat milk", ["Oaty"])).toBe(false);
  });
});
