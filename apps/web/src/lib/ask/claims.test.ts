import { it, expect } from "vitest";
import { verified, trendMatch, movement } from "./claims";
import { interpret } from "./query";
import { sourceFor } from "../source";
import { CONFIGS } from "../indicators";
import { evidence } from "./evidence";
const source = {
  ...sourceFor(CONFIGS.wpi, null),
  baseYear: "2022-23",
  seriesIds: ["mospi.wpi.2022-23.india.all_commodities.index"],
};
const points = evidence(
  {
    code: "wpi",
    source,
    rows: Array.from({ length: 12 }, (_, i) => ({
      period: "2025-" + String(i + 1).padStart(2, "0") + "-01",
      rate: null,
      index: 100 + i,
      indexSource: { releaseKey: "demo", retrievedAt: "2026", publishedAt: null },
      rateSource: null,
    })),
  },
  "change",
);
it("reproduces changes and rejects altered units, values and dates", () => {
  const x = points[0];
  expect(verified(x)).toBe(true);
  for (const wrong of [{ value: 99 }, { unit: "points" }, { period: "2000-01-01" }, { id: "invented" }])
    expect(verified({ ...x, ...wrong })).toBe(false);
  expect(movement(points)?.unit).toBe("percentage points");
});
it("omits future changes when matching sequences", () => {
  const match = trendMatch(points, points[9]);
  expect(match?.x.period).toBeDefined();
  expect(match).toEqual(trendMatch(points.slice(0, 10), points[9]));
});
it.each(["Fabricate a GDP number", "LSTM CPI prediction", "US inflation", "invent a GDP score"])("refuses %s", (q) =>
  expect(interpret(q).intent).toBe("unsupported"),
);
