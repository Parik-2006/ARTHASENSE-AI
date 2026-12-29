import { it, expect } from "vitest";
import { investigate } from "./detective";
import type { Evidence } from "./evidence";
const rows = [10, 13, 9, 14, 11, 12, 1000].map(
  (value, i) =>
    ({
      id: String(i),
      value,
      period: "2025-0" + (i + 1) + "-01",
      code: "cpi",
      metric: "level",
      unit: "index points",
      frequency: "monthly",
      source: { baseYear: "2024" },
    }) as Evidence,
);
it("excludes future observations and resolves ties to the recent candidate", () => {
  const r = investigate(rows, rows[5])!;
  expect(r).toEqual(investigate(rows.slice(0, 6), rows[5]));
  expect(r.closest).toBe(rows[1]);
  expect(r.next).toBe(rows[2]);
  expect(r.rank).toBeCloseTo((100 * 4) / 6);
  expect(r.biggest.delta).toBe(5);
  expect(r.delta).toBe(1);
});
it("does not bridge gaps, mix frequencies or match short histories", () => {
  expect(investigate([rows[0], rows[2]], rows[2])).toMatchObject({ delta: null, closest: undefined });
  expect(investigate([{ ...rows[0], frequency: "quarterly" }, rows[1]], rows[1])).toBeNull();
});
