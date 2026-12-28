import { validHistory, validRuns } from "./validation";
import { describe, it, expect } from "vitest";
import {
  project,
  ratio,
  fy,
  shift,
  power,
  csv,
  number,
  qualify,
  comparable,
  type Run,
  type Obs,
} from "./math";
import { annual } from "./archive";
describe("research calculations", () => {
  it.each([
    [0, 100],
    [10, 121],
    [-10, 81],
  ])("compounds annual rate %s over two years", (rate, end) => {
    expect(project(100, rate, 24, 12)).toBeCloseTo(end);
    expect(project(100, rate, 8, 4)).toBeCloseTo(end);
  });
  it("keeps the original level and uses a fractional year", () => {
    expect(project(100, 12, 0, 12)).toBe(100);
    expect(project(100, 12, 1, 12)).toBeCloseTo(100 * Math.pow(1.12, 1 / 12));
    expect(project(100, 12, 1, 4)).toBeCloseTo(100 * Math.pow(1.12, 0.25));
  });
  it.each([-100, -101, Infinity, NaN, 101])("rejects invalid rate %s", (rate) =>
    expect(() => project(100, rate, 1, 12)).toThrow(),
  );
  it("rejects invalid horizons, frequency and overflow", () => {
    for (const step of [-1, 0.5, 121])
      expect(() => project(100, 2, step, 12)).toThrow();
    expect(() => project(100, 2, 1, 6)).toThrow();
    expect(() => project(Number.MAX_VALUE, 100, 12, 12)).toThrow();
  });
  it("restricts the input grammar", () => {
    for (const s of ["", " ", "0x10", "1e4", "Infinity", "3.0000001"])
      expect(number(s)).toBeNaN();
    expect(number("-3.75")).toBe(-3.75);
  });
  it("converts to purchasing power with an inverse index ratio", () => {
    expect(power(1000, 100, 125)).toBe(800);
    expect(power(1000, 100, 0)).toBeNull();
  });
  it("reports decreases, positive growth and zero denominators", () => {
    expect(ratio(90, 100)).toBe(-10);
    expect(ratio(110, 100)).toBe(10);
    expect(ratio(1, 0)).toBeNull();
  });
  it("maps fiscal quarters across a calendar year", () => {
    expect(fy("2025-01-01")).toBe("Q4 FY2024–25");
    expect(fy("2025-04-01")).toBe("Q1 FY2025–26");
    expect(shift("2025-01-01", -3)).toBe("2024-10-01");
  });
  it("rejects incomplete fiscal years even if there are four rows", () => {
    const rows = [0, 3, 6, 9].map(
      (i) => ({ period: shift("2024-04-01", i), value: 10 }) as Obs,
    );
    expect(annual(rows, rows[0].period)).toBe(40);
    rows[2] = rows[1];
    expect(annual(rows, rows[0].period)).toBeNull();
  });
  it("escapes formulas, text and quotes without changing numeric signs", () => {
    const text = csv([{ description: '=X,"y"', change: -1, missing: null }]);
    expect(text).toContain(`"'=X,""y""","-1",""`);
  });
});
function sample(n: number): Run {
  return {
    id: 1,
    model: "naive",
    version: "1",
    start: null,
    cutoff: null,
    issued: "2026-01-01",
    seed: null,
    config: "{}",
    inputs: [],
    kind: "backtest",
    state: "completed",
    origins: "one",
    snapshot: "data",
    suite: "v4",
    horizon: 1,
    metrics: { mae: 0 },
    counts: {
      eligible: n,
      attempted: n,
      candidate: n,
      successful: n,
      failed: 0,
    },
    rows: Array.from({ length: n }, (_, i) => ({
      origin: String(i),
      target: String(i + 1),
      prediction: i,
      step: 1,
      lo80: null,
      lo95: null,
      hi80: null,
      hi95: null,
      method: null,
      status: "retrospective",
      publication: null,
      release: null,
      error: 0,
      actual: i,
    })),
  } satisfies Run;
}
describe("historical qualification", () => {
  it.each([
    [4, "Insufficient"],
    [5, "Indicative"],
    [11, "Indicative"],
    [12, "Rankable"],
  ] as const)("respects %s-origin boundaries", (n, status) =>
    expect(qualify(sample(n))).toBe(status),
  );
  it("rejects failed and incomplete runs", () => {
    const run = sample(12);
    expect(qualify({ ...run, state: "skipped" })).toBe("Insufficient");
    expect(qualify({ ...run, kind: "forecast" })).toBe("Insufficient");
    expect(qualify({ ...run, counts: { ...run.counts, failed: 1 } })).toBe(
      "Insufficient",
    );
  });
  it("requires the same historical outcomes, origins and snapshots", () => {
    const x = sample(12),
      y = sample(12);
    expect(comparable(x, y)).toBe(true);
    for (const change of [
      { snapshot: "other" },
      { horizon: 2 },
      { seed: 23 },
      { suite: "different" },
      { origins: "other" },
    ])
      expect(comparable(x, { ...y, ...change })).toBe(false);
    y.rows[0].actual = 8;
    expect(comparable(x, y)).toBe(false);
  });
});

describe("Research response validation", () => {
  it("refuses malformed or absent API payloads", () => {
    for (const input of [undefined, null, {}, [{}], [null], "offline"]) {
      expect(validHistory(input, "cpi")).toBe(false);
      expect(validRuns(input)).toBe(false);
    }
  });
  it("rejects incompatible history or duplicate periods", () => {
    const point = {
      period: "2025-01-01",
      series: "cpi",
      base: "2024",
      frequency: "monthly",
      value: 100,
      original: 100,
      source: "https://api.mospi.gov.in/api/cpi/getCPIData",
      release: "example",
      kind: "official current",
    };
    const good = {
      history: [point],
      snapshot: "example",
      sectors: [],
      revisions: [],
    };
    expect(validHistory(good, "cpi")).toBe(true);
    expect(validHistory(good, "iip")).toBe(false);
    expect(validHistory({ ...good, history: [point, point] }, "cpi")).toBe(
      false,
    );
    for (const patch of [
      { value: NaN },
      { period: "bad" },
      { release: "synthetic" },
      { source: "invalid" },
    ]) {
      expect(
        validHistory({ ...good, history: [{ ...point, ...patch }] }, "cpi"),
      ).toBe(false);
    }
  });
  it("rejects mismatched horizons, reversed bounds and false pending scores", () => {
    const run = sample(1);
    run.inputs = ["example"];
    const point = {
      ...run.rows[0],
      origin: "2025-01-01",
      target: "2025-02-01",
    };
    expect(validRuns([{ ...run, rows: [point] }])).toBe(true);
    for (const patch of [
      { step: 2 },
      { target: "2024-12-01" },
      { lo80: 5, hi80: 2 },
      { status: "pending" },
    ]) {
      expect(validRuns([{ ...run, rows: [{ ...point, ...patch }] }])).toBe(
        false,
      );
    }
  });
});
