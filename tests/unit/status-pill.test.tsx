import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { StatusPill } from "~/components/nav-shell";
import { daysLeftLabel, daysLeftTone } from "~/features/stock/ui/days-left-status";

describe("StatusPill", () => {
  test("each tone uses its own token pair", () => {
    expect(renderToStaticMarkup(<StatusPill tone="ok">Sure</StatusPill>)).toContain("bg-ok-bg text-ok-text");
    expect(renderToStaticMarkup(<StatusPill tone="warn">Low</StatusPill>)).toContain("bg-warn-bg text-warn-text");
    expect(renderToStaticMarkup(<StatusPill tone="bad">Out soon</StatusPill>)).toContain("bg-bad-bg text-bad-text");
  });

  test("a stock status always renders a word, never colour alone (US-08)", () => {
    for (const daysLeft of [null, 0, 0.4, 1, 3.9, 12]) {
      const html = renderToStaticMarkup(
        <StatusPill tone={daysLeftTone(daysLeft)}>{daysLeftLabel(daysLeft)}</StatusPill>,
      );
      const text = html.replace(/<[^>]+>/g, "").trim();
      expect(text.length).toBeGreaterThan(0);
    }
  });
});
