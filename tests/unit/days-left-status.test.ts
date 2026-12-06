import { describe, expect, test } from "bun:test";
import { daysLeftLabel, daysLeftTone } from "~/features/stock/ui/days-left-status";

describe("daysLeftTone", () => {
  test("null (no usage data) is warn, not bad", () => {
    expect(daysLeftTone(null)).toBe("warn");
  });

  test("less than a day left is bad", () => {
    expect(daysLeftTone(0.5)).toBe("bad");
  });

  test("zero days left is bad", () => {
    expect(daysLeftTone(0)).toBe("bad");
  });

  test("a day or more left is warn", () => {
    expect(daysLeftTone(1)).toBe("warn");
    expect(daysLeftTone(4.9)).toBe("warn");
  });
});

describe("daysLeftLabel", () => {
  test("null (no usage data) reads Low", () => {
    expect(daysLeftLabel(null)).toBe("Low");
  });

  test("less than a day left reads Out soon", () => {
    expect(daysLeftLabel(0.5)).toBe("Out soon");
  });

  test("a day or more left floors to whole days, never rounds up", () => {
    expect(daysLeftLabel(1)).toBe("1d left");
    expect(daysLeftLabel(3.9)).toBe("3d left");
    expect(daysLeftLabel(4.1)).toBe("4d left");
  });
});
