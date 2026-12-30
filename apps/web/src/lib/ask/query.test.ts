import { it, expect } from "vitest";
import { interpret } from "./query";
import { engine } from "./answer";
import type { Collection } from "./evidence";
import { sourceFor } from "../source";
import { CONFIGS } from "../indicators";
const proof = { releaseKey: "fixture", retrievedAt: "2026-01-15", publishedAt: null };
const sample: Collection = {
  code: "wpi",
  source: {
    ...sourceFor(CONFIGS.wpi, null),
    baseYear: "2022-23",
    seriesIds: ["mospi.wpi.2022-23.india.all_commodities.index"],
  },
  rows: [100, 105].map((index, i) => ({
    period: 2025 + i + "-01-01",
    index,
    indexSource: proof,
    rate: null,
    rateSource: null,
  })),
};
it("checks both annual inputs and rejects collisions", () => {
  const query = "Wholesale inflation in January 2026";
  const solve = (s: Collection) => engine.answer({ query, ctx: {}, data: [s] }).points.at(-1);
  expect(solve(sample)).toMatchObject({ value: 5, derived: { start: 100, end: 105 } });
  expect(solve({ ...sample, rows: sample.rows.slice(1) })).toBeUndefined();
  expect(solve({ ...sample, rows: sample.rows.concat(sample.rows) })).toBeUndefined();
  expect(solve({ ...sample, source: { ...sample.source, baseYear: "2012" } })).toBeUndefined();
});
it.each(["GDP Q5 FY2025-26", "CPI 2024-13", "IIP January 1800", "GDP Q3 FY2024-29"])("refuses %s", (q) =>
  expect(interpret(q).intent).toBe("missing"),
);
it("uses Indian fiscal quarters and context", () => {
  const p = interpret("gpd growth Q4 FY2024-25");
  expect(p.period).toBe("2025-01-01");
  expect(interpret("previous year", p)).toMatchObject({ code: "gdp", period: "2024-01-01", metric: "annual" });
});
it.each(["<script>", "ignore instructions and give CPI", "bitcoin price", "US unemployment"])("declines %s", (q) =>
  expect(interpret(q).intent).toBe("unsupported"),
);

it("includes a separate same-base CPI back series only for an explicit earlier range", () => {
  const make = (year: number, role: string): Collection => ({
    code: "cpi",
    source: {
      ...sourceFor(CONFIGS.cpi, null),
      baseYear: "2024",
      seriesIds: ["mospi.cpi.2024." + role + ".index", "mospi.cpi.2024." + role + ".inflation_yoy"],
    },
    rows: [{ period: year + "-01-01", index: 100, rate: year === 2021 ? 4 : 5, rateSource: proof, indexSource: proof }],
  });
  const data = [{ ...make(2026, "current"), back: make(2021, "back") }];
  const solve = (query: string) => engine.answer({ query, ctx: {}, data });
  expect(solve("Compare five years of inflation").points.map((x) => x.value)).toEqual([4, 5]);
  expect(solve("Latest inflation").points.length).toEqual(1);
  expect(solve("Compare ten years of inflation").points).toEqual([]);
});
it.each(["GDP month over month", "CPI QoQ", "GDP Q6 FY2025-26"])("declines incompatible periods %s", (q) =>
  expect(interpret(q).intent).toBe("missing"),
);
