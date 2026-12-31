import { it, expect } from "vitest";
import { travel } from "./window";
import { cost, type Reading } from "../life/math";
const now = Date.parse("2027-01-15");
const row = (period: string, value = 100): Reading => ({
  period,
  value,
  base: "2024",
  unit: "index",
  kind: "official current",
  classification: "final",
  published: "2026-12-14",
  release: "test",
  source: "https://example.org",
});
const rows = [
  "2025-11",
  "2025-12",
  "2026-01",
  "2026-05",
  "2026-08",
  "2026-10",
  "2026-11",
].map((s) => row(s + "-01"));
it("filters bounds, impossible pairs and exact shortcuts", () => {
  const w = travel(rows, "2025-11-01", "bad", now)!;
  expect(w.all).toEqual(["2025-12-01", "2026-11-01"]);
  expect(w.left.every((r) => r.period < w.b.period)).toBe(true);
  expect(w.right.every((r) => r.period > w.a.period)).toBe(true);
  expect(w.shortcuts.map((r) => r.label)).toEqual(["1M", "3M", "6M"]);
  expect(travel(rows, "2026-11-01", "2026-01-01", now)?.a.period).toBe(
    "2025-12-01",
  );
});
it("requires a valid completed and published pair", () => {
  const a = rows[1],
    b = rows[2];
  for (const r of [
    { ...b, value: 0 },
    { ...b, value: NaN },
    { ...b, base: "2012" },
    { ...b, unit: "x" },
    { ...b, published: null, release: "" },
    { ...b, published: "2027-02-10" },
    row("2027-03-01"),
    row("2026-13-01"),
  ])
    expect(travel([a, r], null, null, now)).toBeNull();
  expect(travel([], null, null, now)).toBeNull();
  expect(
    travel([{ ...a, published: null }, b], null, null, now)?.a.period,
  ).toBe(a.period);
});
it("unlocks a year when the December reading arrives", () => {
  const w = travel([...rows, row("2026-12-01")], null, null, now)!;
  expect(w.shortcuts.map((r) => r.label)).toEqual(["1M", "1Y"]);
});
it.each([500, 1000, 5000, 5678, 10000, 125.75])(
  "distinguishes cash and buying power for %s",
  (v) => {
    for (const end of [90, 100, 110]) {
      const x = cost(rows[1], row("2026-04-01", end), v)!;
      expect(x.later).toBeCloseTo((v * end) / 100, 9);
      expect(x.power).toBeCloseTo((v * 100) / end, 9);
      expect(Math.sign(x.power - v)).toBe(Math.sign(100 - end));
    }
  },
);
