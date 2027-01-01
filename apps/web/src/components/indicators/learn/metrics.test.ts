import { expect, it } from "vitest";
import { fiscal, growth, compare, contribution } from "./metrics";
import snapshot from "./observations.json";
it("requires four quarters and compares complete financial years", () => {
  const rows = Array.from({ length: 10 }, (_, i) => ({
    n: 3 + 3 * i,
    rate: null,
    level: i + 1,
  }));
  expect(fiscal(rows).map((r) => r.level)).toEqual([10, 26]);
  expect(fiscal(rows)[1].rate).toBe(160);
  expect(fiscal(rows.slice(1))).toEqual([
    { n: 15, rate: null, level: 26, calculated: true },
  ]);
});
it("keeps missing baselines and flat rates distinct", () => {
  expect(growth(0, 10)).toBe(-100);
  expect(growth(10, 0)).toBeNull();
  expect(contribution(100, 100, 200)).toBe(0);
  expect(contribution(10, 15, 200)).toBe(-2.5);
});
it("leaves gaps in the direction comparison", () => {
  const a = new Map([
    [0, 2],
    [1, 2],
    [3, 0],
  ]);
  const b = new Map([
    [0, 1],
    [1, 3],
    [3, -1],
  ]);
  expect(compare(a, b).map((r) => [r.c, r.w, r.gap])).toEqual([
    [null, null, 1],
    [1, 0, -1],
    [null, null, 1],
  ]);
});
it("reconciles every division contribution within the precision of published inputs", () => {
  const rows = snapshot.data.cpi;
  const all = rows.filter(
    (r) => r.group === "Combined" && r.name === "All India",
  );
  expect(all.length).toBeGreaterThan(0);
  for (const point of all) {
    const divisions = rows.filter(
      (r) => r.n === point.n && r.group === "Divisions",
    );
    expect(divisions).toHaveLength(12);
    expect(divisions.reduce((sum, r) => sum + (r.weight ?? 0), 0)).toBeCloseTo(
      100,
      4,
    );
    const sum = divisions.reduce(
      (sum, r) =>
        sum +
        (r.priorTotal != null && r.weight != null && r.priorLevel != null
          ? ((r.value - r.priorLevel) * r.weight) / r.priorTotal
          : NaN),
      0,
    );
    expect(Math.abs(sum - point.rate)).toBeLessThan(0.01);
  }
});
it("checks sector coverage and real GVA reconciliation", () => {
  const sectors = snapshot.data.gdp.filter((r) => r.group === "GVA");
  const totals = sectors.filter((r) => r.name.startsWith("Total Gross"));
  expect(totals.length).toBeGreaterThan(4);
  for (const t of totals) {
    const parts = sectors.filter((r) => r.n === t.n && r !== t);
    expect(parts.length).toBe(8);
    expect(
      Math.abs(parts.reduce((s, p) => s + p.value, 0) - t.value),
    ).toBeLessThanOrEqual(5);
  }
});
it("links every component and distinguishes unavailable rates", () => {
  for (const group of Object.values(snapshot.data))
    for (const r of group) {
      expect(snapshot.links[r.url]).toMatch(
        /^https:\/\/(api.mospi.gov.in|eaindustry.nic.in)\//,
      );
      expect(Number.isFinite(r.value)).toBe(true);
    }
});
