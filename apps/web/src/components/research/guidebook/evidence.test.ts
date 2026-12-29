import { describe, it, expect } from "vitest";
import { type Run, type Obs, type Point, shift, qualify, csv } from "../math";
import {
  advantage,
  baseline,
  eligible,
  examples,
  inside,
  outcome,
  passport,
  related,
  summarize,
  training,
} from "./evidence";
const history = Array.from(
  { length: 18 },
  (_, i) =>
    ({
      value: 100 + i,
      period: shift("2024-01-01", i),
      release: "verified",
      unit: "index",
      base: "2024",
      kind: "official current",
    }) as Obs,
);
const rows = history
  .slice(6)
  .map(
    (x, i) =>
      ({
        origin: history[i + 5].period,
        target: x.period,
        actual: x.value,
        prediction: x.value + ((i % 3) - 1),
        error: (i % 3) - 1,
        step: 1,
        status: "retrospective",
        lo80: null,
        hi80: null,
        lo95: null,
        hi95: null,
      }) as Point,
  );
const run = {
  id: 1,
  kind: "backtest",
  version: "1",
  model: "rf",
  horizon: 1,
  state: "completed",
  start: history[0].period,
  cutoff: rows.at(-1)!.origin,
  snapshot: "digest",
  origins: "origins",
  metrics: { mae: 2 / 3 },
  suite: "v4_linked",
  rows,
  inputs: ["verified"],
  config: "{}",
  seed: 0,
  counts: {
    eligible: 12,
    attempted: 12,
    candidate: 12,
    failed: 0,
    successful: 12,
  },
  issued: "2025-07-02",
} as Run;
const ref = {
  ...run,
  id: 2,
  model: "naive",
  metrics: { mae: 1 },
  rows: rows.map((p) => ({ ...p, prediction: p.actual! - 1, error: -1 })),
};
const future = {
  ...run,
  id: 3,
  kind: "forecast",
  cutoff: history.at(-1)!.period,
};
const pending = {
  ...rows[0],
  origin: future.cutoff,
  target: "2025-07-01",
  status: "pending",
  actual: null,
  error: null,
};
describe("teaching metrics", () => {
  it("uses the signed error convention", () => {
    const s = summarize([2, -1, -3], [90, 93, 94])!;
    expect(s.mae).toBe(2);
    expect(s.bias).toBe(-2 / 3);
    expect(s.mse).toBe(14 / 3);
    expect(s.rmse).toBeCloseTo(Math.sqrt(14 / 3));
    expect(s.scale).toBe(2);
    expect(s.mase).toBe(1);
  });
  it("shows why cancellation matters", () =>
    expect(summarize([-10, 10])).toMatchObject({ mae: 10, bias: 0 }));
  it("penalises a large miss", () => {
    const r = summarize([0, 0, 90])!;
    expect(r.rmse).toBeGreaterThan(r.mae);
  });
  it("rejects non-finite samples", () =>
    expect(summarize([Infinity])).toBeNull());
  it("rejects missing samples", () => expect(summarize([])).toBeNull());
  it.each([[0], [100], [NaN]])("withholds an invalid training scale %s", (v) =>
    expect(summarize([2], [v, v])?.mase).toBeNull(),
  );
  it.each([
    [2, 2, 4, true],
    [4, 2, 4, true],
    [1, 2, 4, false],
    [5, 2, 4, false],
    [3, 4, 2, null],
    [3, null, 2, null],
    [null, 2, 4, null],
  ] as const)("checks coverage %s %s %s", (v, l, h, x) =>
    expect(inside(v, l, h)).toBe(x),
  );
});
describe("record lineage", () => {
  it("keeps only matched training releases at or before the cutoff", () => {
    expect(training(history, run, rows[0])).toHaveLength(6);
    expect(training(history, { ...run, inputs: ["other"] }, rows[0])).toEqual(
      [],
    );
  });
  it("rejects absent starts", () =>
    expect(training(history, { ...run, start: null }, rows[0])).toHaveLength(
      0,
    ));
  it("checks monthly versus quarterly timing", () => {
    expect(eligible(run, "cpi")).toBe(true);
    expect(eligible(run, "gdp")).toBe(false);
  });
  it.each([
    { actual: null },
    { error: 0 },
    { status: "pending" },
    { target: "2025-04-01" },
    { step: 3 },
  ])("rejects invalid rows %o", (x) =>
    expect(
      eligible(
        { ...run, rows: [{ ...rows[0], ...x }, ...rows.slice(1)] },
        "cpi",
      ),
    ).toBe(false),
  );
  it.each([
    { suite: "other" },
    { start: "2023-04-01" },
    { snapshot: "other" },
    { seed: 1 },
    { origins: "other" },
    { horizon: 2 },
    { model: "rf" },
    { cutoff: null },
    { state: "failed" },
  ])("withholds unmatched baseline %o", (v) =>
    expect(baseline(run, [{ ...ref, ...v }], "cpi")).toBeUndefined(),
  );
  it("compares exactly matched samples", () => {
    expect(baseline(run, [ref], "cpi")?.id).toBe(2);
    expect(advantage(run, ref)).toBeCloseTo(100 / 3);
  });
  it("withholds zero reference", () =>
    expect(advantage(run, { ...ref, metrics: { mae: 0 } })).toBeNull());
  it("excludes incomplete records", () =>
    expect(qualify({ ...run, rows: rows.slice(1) })).toBe("Insufficient"));
  it("distinguishes signed misses", () => {
    const e = examples(rows, "cpi", ref);
    expect(e).toMatchObject({ over: 4, under: 4, ties: 4 });
    expect(e.choices.Closest?.error).toBe(0);
    expect(e.choices["Naive closer"]).toBeUndefined();
  });
  it("does not count an unverified outcome", () =>
    expect(outcome({ ...pending, actual: 100 }, future)).toBeNull());
  it.each(["published", "revised"])("requires a later %s release", (status) => {
    const p = { ...pending, status, actual: 120, publication: "2025-08-01" };
    expect(outcome(p, future)).toBe(120);
    expect(outcome({ ...p, publication: future.issued }, future)).toBeNull();
  });
  it("requires unambiguous evidence for an issue", () => {
    expect(related("cpi", future, pending, [run])).toBe(run);
    expect(related("cpi", future, pending, [run, run])).toBeUndefined();
    expect(
      related("cpi", future, pending, [{ ...run, config: "other" }]),
    ).toBeUndefined();
  });
  it("exports a consistent record", () => {
    const record = passport("cpi", run, rows[0], [run, ref], history);
    expect(record).toMatchObject({
      signed_error: -1,
      absolute_error: 1,
      naive_run: 2,
      eligible: 12,
      matched_history_count: 6,
    });
    expect(csv([record])).toContain("origin_release");
  });
  it("keeps pending fields empty", () =>
    expect(passport("cpi", future, pending, [run], history)).toMatchObject({
      actual: null,
      absolute_error: null,
      signed_error: null,
    }));
});
