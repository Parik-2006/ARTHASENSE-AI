import { it, expect } from "vitest";
import { overview, record, breakdown } from "./canonical";
import { rates, type Book } from "./model";
import { cost } from "../life/math";
import { csv, codes, type Code } from "@/components/research/math";
function fixture(code: Code): Book {
  const history = [
    "2025-01-01",
    code === "gdp" ? "2025-10-01" : "2025-12-01",
    "2026-01-01",
  ].map((period, i) => ({
    period,
    value: [100, 101, 102.79][i],
    base: "test",
    unit: "points",
    kind: "official current",
    source: "https://example.org",
    release: "version-" + i,
    published: "2026-02-14",
    classification: "provisional",
  }));
  return {
    code,
    history,
    rates: code === "wpi" ? {} : { "2026-01-01": 2.8 },
    revisions: [],
    originals: {},
    missingRates: false,
  };
}
it.each(codes)(
  "keeps %s headline and evidence aligned through revisions",
  (k) => {
    const s = fixture(k),
      x = s.history.at(-1)!;
    for (const change of [false, true]) {
      if (change) {
        s.revisions.push({ ...x });
        x.release = "revised";
        x.value = 105;
        x.classification = "revised";
        x.published = "2026-03-14";
        delete s.rates[x.period];
      }
      const card = overview(s),
        story = rates(s),
        row = record(s, x);
      expect(card.evidence).toEqual(row);
      expect(card.rows.at(-1)?.rate).toBe(story.r);
      expect(row.headline).toBe(story.r);
      expect(row.previousLevel).toBe(story.p?.value);
      expect(row.previousPeriod).toBe(story.p?.period);
      expect(row.calculated).toBeCloseTo(change ? 5 : 2.79);
      expect(row.headline).toBeCloseTo(change ? 5 : k === "wpi" ? 2.79 : 2.8);
      expect(row.revisions).toBe(+change);
      for (const v of [
        x.period,
        x.published,
        x.base,
        x.classification,
        x.source,
        x.release,
        String(row.calculated),
      ])
        expect(csv([row])).toContain(v);
    }
  },
);
it("does not fall back to a prior month or mix incompatible bases", () => {
  const s = fixture("cpi");
  s.rates = { "2025-12-01": 3 };
  s.history[0].base = "other";
  expect(overview(s).rows.at(-1)?.rate).toBeNull();
  expect(rates(s).r).toBeNull();
  expect(cost(s.history[0], s.history[2], 1000)).toBeNull();
  s.history = [];
  expect(overview(s).failed).toBe(true);
});
it("retains reciprocal basket and wallet estimates", () => {
  const [a, , b] = fixture("cpi").history;
  a.value = 87.8;
  b.value = 110.43;
  const v = cost(a, b, 1000)!;
  expect(v.later).toBeCloseTo(1257.74);
  expect(v.power).toBeCloseTo(795.07);
  expect(v.change).toBeCloseTo(25.77);
  expect(v.later * v.power).toBeCloseTo(1e6);
});
it("requires complete reconciled GVA before apportionment", () => {
  const rows = Array.from({ length: 8 }, (_, n) => ({
    name: String(n),
    value: 100,
  }));
  expect(breakdown(rows)).toEqual([]);
  expect(breakdown([...rows, { name: "total", value: 800 }])[0].share).toBe(
    12.5,
  );
  expect(breakdown([...rows, { name: "total", value: 900 }])).toEqual([]);
});
