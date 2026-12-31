import { describe, expect, it } from "vitest";
import {
  annualExample,
  annualPair,
  classification,
  direction,
  examples,
  explainGap,
  fiscal,
  interval,
  latestPair,
  outputPair,
  priceWords,
  question,
  simulate,
} from "./learning";
import { wholesale } from "./wholesale";
import edition from "./commodity.json";
import { shift } from "@/components/research/math";
import type { Book } from "./model";
function fixture(): Book {
  return {
    code: "wpi",
    rates: {},
    revisions: [],
    missingRates: false,
    originals: {},
    history: edition.dates.map((period, i) => ({
      period,
      value: edition.series[0].values[i],
      unit: "index",
      base: "2022-23",
      kind: "official current",
      classification: "test",
      release: "test",
      published: null,
      source: "https://example.org",
    })),
  };
}
const begin = "2026-10-01",
  last = "2026-11-01";
describe("Reference amounts", () => {
  it.each([0, 1, 2, 3])(
    "uses matched series %i without modifying originals",
    (item) => {
      const s = fixture(),
        r = wholesale(s, item, begin, last, "500"),
        profile = edition.series[item + 1];
      expect(r.code).toBe(profile.code);
      expect(r.result?.later).toBeCloseTo(
        (500 * profile.values.at(-1)!) / profile.values.at(-2)!,
        10,
      );
      expect(r.provisional).toBe(true);
      expect(s.history.at(-1)?.value).toBe(113.6);
    },
  );
  it("falls back when the workbook and the archive diverge", () => {
    const s = fixture();
    s.history.at(-1)!.value = 120;
    const r = wholesale(s, 0, begin, last, "500");
    expect(r.title).toBe(classification);
    expect(r.source).toBeNull();
    expect(r.result?.later).toBeCloseTo((500 * 120) / 113.3);
  });
  it.each(["", "0", "0.001", "-1", "Infinity", "1e3", "1000000001"])(
    "rejects invalid money %s",
    (value) =>
      expect(wholesale(fixture(), 0, begin, last, value).result).toBeNull(),
  );
  it("never bridges missing dates or incompatible editions", () => {
    const s = fixture(),
      x = s.history.at(-1)!;
    expect(latestPair(s, x)).toBe(begin);
    s.history.at(-2)!.base = "unlinked";
    expect(interval(s, begin, last, "100")).toBeNull();
    expect(interval(s, last, begin, "100")).toBeNull();
    expect(interval(s, "2010-12-01", last, "100")).toBeNull();
    expect(latestPair(s, x)).toBe("2026-09-01");
  });
  it.each(examples.map((base, i) => ({ base, i })))(
    "balances costs and shock deltas $i",
    ({ base }) => {
      expect(simulate(base, base)).toEqual({
        original: 100,
        updated: 100,
        difference: 0,
        change: 0,
      });
      const updated = [...base];
      updated[0] -= 10;
      expect(simulate(base, updated).change).toBe(-10);
      updated[0] += 30;
      expect(simulate(base, updated).difference).toBe(20);
    },
  );
  it("keeps two baskets separate", () => {
    expect(annualExample(1000, -0.2)?.total).toBe(998);
    expect(annualExample(1000, 1.41)?.total).toBeCloseTo(1014.1);
    expect(explainGap(-0.2, 1.41)).toContain("1.61 percentage points");
    expect(annualExample(1000, null)).toBeNull();
    expect(annualExample(1000, 0)?.change).toBe(0);
    expect(annualPair(fixture(), fixture(), "2001-01-01").w).toBeNull();
  });
  it.each([
    [-1, 1, "shop prices"],
    [-1, -2, "falling"],
    [3, 1, "wholesale prices rising faster"],
    [1, 3, "household prices rising faster"],
    [1, 1, "together"],
    [null, 2, "compare"],
  ] as const)("explains %s and %s", (a, b, word) =>
    expect(question(a, b)).toContain(word),
  );
  it("labels direction and equal values", () => {
    expect(explainGap(0, 0)).toMatch(/equal/);
    expect(priceWords("consumer", 0)).toContain("unchanged");
    expect(direction(null)).toBe("Unavailable");
    expect([2, -2, 0].map(direction)).toEqual([
      "↑ Increase",
      "↓ Decrease",
      "→ Unchanged",
    ]);
  });
});
describe("Output", () => {
  it("rejects incomplete fiscal years", () => {
    const s = fixture();
    s.code = "gdp";
    s.history = s.history
      .slice(0, 8)
      .map((r, i) => ({ ...r, period: shift("2024-04-01", 3 * i) }));
    expect(fiscal(s)).toHaveLength(2);
    s.history.splice(2, 1);
    expect(fiscal(s)).toHaveLength(1);
  });
  it.each([90, 100, 110])(
    "explains an output of %i and uses a common baseline",
    (value) => {
      const x = { ...fixture().history[0], value: 100 },
        y = { ...x, value, period: "2024-07-01" };
      const pair = outputPair(x, y, false)!;
      expect(pair.seasonal).toBe(true);
      expect(pair.duration).toBe("1 year and 1 quarter");
      expect(pair.widths[1] / pair.widths[0]).toBeCloseTo(value / 100);
      expect(pair.per100).toBe(value);
      expect(pair.change).toBe(value - 100);
      expect(outputPair(y, x, false)).toBeNull();
    },
  );
});

it("keeps all 44 monthly columns including Excel column AB", () => {
  expect(edition.dates).toHaveLength(44);
  for (let i = 0; i < 44; i++) {
    expect(edition.dates[i]).toBe(shift("2023-04-01", i));
  }
  for (const row of edition.series) {
    expect(row.values).toHaveLength(44);
  }
});
