import { it, expect } from "vitest";
import { indiaDay, dailyIndex, dailySpec, untilTomorrow } from "./daily";
import {
  destination,
  watches,
  compareVisit,
  preferenceKeys,
} from "./preferences";
import type { Series } from "../intelligence/life/math";
function sample(period = "2025-01-01", value = 101, base = "2024") {
  return {
    code: "cpi",
    history: [
      {
        period,
        value,
        base,
        unit: "points",
        kind: "official current",
        source: "test",
        release: "test",
        classification: null,
        published: null,
      },
    ],
    revisions: [],
  } as Series;
}
const saved = JSON.stringify([sample()]);
it("changes questions at midnight IST, even with a UTC browser", () => {
  const midnight = Date.parse("2026-12-29T18:30:00Z");
  expect(untilTomorrow(midnight - 1)).toBe(1);
  expect(indiaDay(midnight)).toBe(indiaDay(midnight - 1) + 1);
  expect(indiaDay(midnight + 86399999)).toBe(indiaDay(midnight));
});
it("rotates eligible monthly topics and historical origins without GDP", () => {
  const days = Array.from({ length: 21 }, (_, i) => i + 20000);
  expect(new Set(days.map((i) => dailySpec(i).code))).toEqual(
    new Set(["cpi", "wpi", "iip"]),
  );
  expect(
    new Set(days.map((i) => dailySpec(i).code + dailyIndex(i, 12))).size,
  ).toBe(21);
  expect(dailyIndex(20000, 0)).toBe(-1);
});
it("distinguishes archive changes from an evidenced revision", () => {
  const next = sample(undefined, 103);
  expect(compareVisit([next], saved).lines[0]).toContain(
    "Stored value changed",
  );
  next.revisions = sample().history;
  expect(compareVisit([next], saved).lines[0]).toContain("Captured revision");
});
it("detects reference periods and refuses to rewind after an outage", () => {
  expect(compareVisit([sample("2025-02-01")], saved).lines[0]).toContain(
    "New observation",
  );
  const missing = sample();
  missing.history = [];
  const state = compareVisit([missing], saved);
  expect(state.lines).toEqual([]);
  expect(state.next[0].history).toEqual([
    { period: "2025-01-01", value: 101, base: "2024", unit: "points" },
  ]);
});
it("ignores retrieval changes and rejects cross-base comparisons", () => {
  const next = sample();
  Object.assign(next.history[0], { retrieved: "later", salary: 457799 });
  const state = compareVisit([next], saved);
  expect(state.lines).toEqual([]);
  expect(JSON.stringify(state.next)).not.toContain("457799");
  expect(
    compareVisit([sample(undefined, 122, "other")], saved).lines[0],
  ).toContain("definition changed");
});
it("discards damaged entries and strips unknown watchlist fields", () => {
  const ref = { code: "cpi", id: 120, target: "2026-01-01" };
  expect(watches("bad")).toEqual([]);
  expect(
    watches(
      JSON.stringify([
        { ...ref, expense: 787563 },
        ref,
        null,
        { ...ref, id: -1 },
        { ...ref, target: "2026-13-01" },
      ]),
    ),
  ).toEqual([ref]);
  expect(compareVisit([sample()], "[null,{}]").returning).toBe(false);
});
it("only resumes public destinations and clears all per-series flags", () => {
  expect(destination("/forecasting/wpi")).toBe("/forecasting/wpi");
  for (const x of [
    "/scenarios",
    "/forecasting/cpi?pay=777",
    "/indicators/cpi#777",
    "//outside",
    "/methodology/../",
  ])
    expect(destination(x)).toBe("");
  expect(preferenceKeys.filter((k) => k.includes("follow."))).toHaveLength(4);
});
