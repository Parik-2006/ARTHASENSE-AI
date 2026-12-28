import { describe, it, expect } from "vitest";
import {
  at,
  annual,
  basket,
  compatible,
  cost,
  equivalent,
  grow,
  parse,
  rate,
  yearRows,
  years,
  pay,
  period,
  update,
  type Series,
  type Reading,
} from "./math";
import { csv, project } from "@/components/research/math";
const x = {
  value: 100,
  period: "2023-04-01",
  base: "2024",
  unit: "index",
} as Reading;
const y = { ...x, period: "2024-04-01", value: 112 };
const s: Series = { code: "cpi", history: [x, y], revisions: [] };
describe("Annual timing and financial boundaries", () => {
  it.each([
    "",
    " ",
    "-1",
    "Infinity",
    "1e2",
    "12.3456789",
    "NaN",
    "1000000001",
    "0xa",
    "1,00,000",
  ])("rejects %s", (v) => expect(parse(v)).toBeNaN());
  it.each(["-100", "50.01", "-50.01", "--1"])(
    "rejects unsupported rate %s",
    (v) => expect(rate(v)).toBeNaN(),
  );
  it.each(["-1", "21", "1.5", ""])("rejects duration %s", (v) =>
    expect(years(v)).toBeNaN(),
  );
  it.each([0, 1, 5, 10, 20])("supports year %d", (n) => {
    expect(yearRows(n, (x) => x)).toHaveLength(n + 1);
    expect(pay(50000, 6, 6, n).real).toBeCloseTo(50000, 8);
  });
  it.each([Infinity, NaN, -1, 1e19])("blocks uncontrolled amounts %s", (v) =>
    expect(() => grow(v, 4, 1)).toThrow(),
  );
  it("bounds generated paths", () =>
    expect(yearRows(1e10, (x) => x)).toEqual([]));
  it("computes real growth by division", () => {
    const r = pay(50000, 5, 6, 5);
    expect(r.nominal).toBeCloseTo(63814.078125, 6);
    expect(r.required).toBeCloseTo(66911.27888, 5);
    expect(r.real).toBeCloseTo(50000 * (105 / 106) ** 5, 7);
    expect(r.annualReal).toBeCloseTo(-100 / 106, 9);
    expect(r.gap).toBeCloseTo(-3097.200755, 6);
    expect(r.change).toBeCloseTo(100 * ((105 / 106) ** 5 - 1), 8);
  });
  it("handles zero salary", () => expect(pay(0, 5, 6, 1).change).toBeNull());
  it("handles deflation and pay cuts", () =>
    expect(pay(100, -5, -10, 1).real).toBeCloseTo(95 / 0.9));
  it("preserves zero spending", () =>
    expect(basket([{ amount: 0, r: 4 }], 10)).toMatchObject({
      total: 0,
      change: null,
      annual: 0,
    }));
  it("compounds each expense before summing", () => {
    const r = basket(
      [
        { amount: 100, r: 10 },
        { amount: 100, r: -10 },
      ],
      2,
    );
    expect(r.total).toBeCloseTo(202);
    expect(r.annual).toBeCloseTo(2424);
    expect(r.delta).toBeCloseTo(2);
    expect(r.change).toBeCloseTo(1);
  });
  it.each([4, 12])("uses equivalent rates at frequency %d", (f) => {
    expect((1 + equivalent(6, f) / 100) ** f).toBeCloseTo(1.06, 12);
    expect(grow(100, 6, f * 10, f)).toBeCloseTo(project(100, 6, f * 10, f), 10);
    expect(grow(100, 6, 20 * f, f)).toBeCloseTo(100 * 1.06 ** 20, 10);
  });
  it("swaps outcomes symmetrically", () => {
    const gap = (a: number, b: number) => grow(30000, a, 5) - grow(30000, b, 5);
    expect(gap(4, 7)).toBe(-gap(7, 4));
    expect(gap(7, 7)).toBe(0);
  });
  it("escapes spreadsheet formula labels", () =>
    expect(csv([{ name: "=A1" }])).toContain("'=A1"));
});
describe("Historical boundaries", () => {
  it("requires exact annual observations", () => {
    expect(annual(s, y)).toBe(12);
    expect(annual(s, x)).toBeNull();
  });
  it("maps to the containing fiscal quarter only", () => {
    expect(at({ ...s, code: "gdp" }, "2023-06-01")).toBe(x);
    expect(at(s, "2023-06-01")).toBeUndefined();
    expect(period("gdp", "2024-01-01")).toMatch(/Q4 FY2023/);
  });
  it("rejects an invalid month", () =>
    expect(at(s, "2023-19-01")).toBeUndefined());
  it("keeps equivalent cost distinct from buying power", () => {
    const r = cost(x, y, 1000)!;
    expect(r.later).toBe(1120);
    expect(r.power).toBeCloseTo(1000 / 1.12);
    expect(r.change).toBe(12);
  });
  it.each([
    { base: "2012" },
    { unit: "other" },
    { value: 0 },
    { value: Infinity },
  ])("suppresses incompatible ratios %o", (v) => {
    expect(compatible(x, { ...y, ...v })).toBe(false);
    expect(cost(x, { ...y, ...v }, 1)).toBeNull();
  });
  it("ignores an unchanged retrieval", () =>
    expect(
      update({ ...s, history: [x, { ...y, release: "different" }] }, s),
    ).toEqual([]));
  it("detects a new period", () =>
    expect(update(s, { ...s, history: [x] })[0]).toContain("New observation"));
  it("distinguishes captured revisions", () =>
    expect(
      update(
        { ...s, history: [{ ...x, value: 101 }, y], revisions: [x] },
        s,
      )[0],
    ).toContain("Captured revision"));
  it("checks base before changed values", () =>
    expect(
      update({ ...s, history: [{ ...y, base: "other" }] }, s)[0],
    ).toContain("definition changed"));
  it("does not treat a missing series as news", () =>
    expect(update({ ...s, history: [] }, s)).toEqual([]));
});
