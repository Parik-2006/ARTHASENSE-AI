import {
  type Code,
  type Run,
  type Point,
  type Obs,
  qualify,
  comparable,
  shift,
} from "../math";
import { eventError, tolerance } from "@/components/forecasting/studio/rules";
export function summarize(errors: number[], train: number[] = []) {
  if (!errors.length || !errors.every(Number.isFinite)) return null;
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const absolute = errors.map(Math.abs),
    mae = mean(absolute),
    mse = mean(errors.map((x) => x * x));
  const scale =
    train.length > 1 && train.every(Number.isFinite)
      ? mean(train.slice(1).map((x, i) => Math.abs(x - train[i])))
      : 0;
  return {
    mae,
    mse,
    rmse: Math.sqrt(mse),
    bias: mean(errors),
    scale,
    mase: scale ? mae / scale : null,
  };
}
export function inside(
  value: number | null,
  lo: number | null,
  hi: number | null,
) {
  return value == null ||
    lo == null ||
    hi == null ||
    ![value, lo, hi].every(Number.isFinite) ||
    lo > hi
    ? null
    : value >= lo && value <= hi;
}
export function eligible(r: Run, code: Code) {
  return (
    qualify(r) !== "Insufficient" &&
    r.rows.every(
      (p) =>
        p.status === "retrospective" &&
        p.target === shift(p.origin, p.step * (code === "gdp" ? 3 : 1)) &&
        p.step === r.horizon &&
        p.actual != null &&
        p.error != null &&
        Math.abs(p.prediction - p.actual - p.error) < 1e-7,
    )
  );
}
export function baseline(r: Run, runs: Run[], code: Code) {
  return eligible(r, code)
    ? runs.find(
        (b) =>
          b.model === "naive" &&
          eligible(b, code) &&
          b.start === r.start &&
          b.cutoff === r.cutoff &&
          comparable(r, b),
      )
    : undefined;
}
export function advantage(r: Run, b?: Run) {
  const x = b?.metrics.mae,
    y = r.metrics.mae;
  return x != null && x > 0 && y != null && b && comparable(r, b)
    ? (100 * (x - y)) / x
    : null;
}
export function training(rows: Obs[], r: Run, p: Point) {
  if (!r.start) return [];
  return rows.filter(
    (x) =>
      x.period >= r.start! &&
      x.period <= p.origin &&
      r.inputs.includes(x.release),
  );
}
export function examples(rows: Point[], code: Code, b?: Run) {
  const t = tolerance(code) + 1e-10;
  const sorted = [...rows].sort(
    (a, b) => Math.abs(a.error!) - Math.abs(b.error!),
  );
  const over = sorted.filter((x) => x.error! > t),
    under = sorted.filter((x) => x.error! < -t);
  const wins = sorted.filter((x) => {
    const ref = b?.rows.find(
      (z) =>
        z.origin === x.origin && z.target === x.target && z.actual === x.actual,
    );
    return ref?.error != null && Math.abs(ref.error) + t < Math.abs(x.error!);
  });
  return {
    over: over.length,
    under: under.length,
    ties: rows.length - over.length - under.length,
    choices: {
      "Largest miss": sorted.at(-1),
      Closest: sorted[0],
      "Above actual": over.at(-1),
      "Below actual": under.at(-1),
      "Naive closer": wins.at(-1),
      Latest: rows.at(-1),
    },
  };
}
export function outcome(p: Point, r: Run) {
  return r.kind === "backtest"
    ? p.actual
    : eventError(p, r.issued) == null
      ? null
      : p.actual;
}
export function related(code: Code, r: Run, p: Point, runs: Run[]) {
  if (r.kind === "backtest") return eligible(r, code) ? r : undefined;
  const options = runs.filter(
    (b) =>
      eligible(b, code) &&
      b.horizon === p.step &&
      b.model === r.model &&
      b.version === r.version &&
      b.config === r.config &&
      b.snapshot === r.snapshot &&
      b.seed === r.seed &&
      b.rows.every((x) => x.target <= p.origin),
  );
  return options.length === 1 ? options[0] : undefined;
}
export function passport(
  code: Code,
  r: Run,
  p: Point,
  runs: Run[],
  history: Obs[],
) {
  const h = training(history, r, p),
    first = h[0],
    last = h.at(-1),
    ev = related(code, r, p, runs),
    b = ev && baseline(ev, runs, code);
  const actual = outcome(p, r),
    error = actual === null ? null : p.prediction - actual;
  const target = history.find(
    (x) => x.period === p.target && x.value === actual,
  );
  return {
    indicator: code,
    series: last?.series,
    unit: last?.unit,
    frequency: last?.frequency,
    base: last?.base,
    source: last?.period === p.origin ? last.source : null,
    origin_release: last?.period === p.origin ? last.release : null,
    origin_level: last?.period === p.origin ? last.value : null,
    origin_kind: last?.period === p.origin ? last.kind : null,
    origin_published: last?.period === p.origin ? last.published : null,
    origin_retrieved: last?.period === p.origin ? last.retrieved : null,
    actual_source: target?.source,
    transformation: Array.from(
      new Set(h.map((x) => (x.divisor ? "divide by " + x.divisor : x.kind))),
    ).join(" | "),
    training_start: r.start,
    origin: p.origin,
    matched_history_count: h.length,
    earliest_matched: first?.period,
    latest_matched: last?.period,
    history_kinds: Array.from(new Set(h.map((x) => x.kind))).join(", "),
    input_releases: r.inputs.join(" | "),
    run: r.id,
    kind: r.kind,
    created: r.issued,
    snapshot: r.snapshot,
    model: r.model,
    version: r.version,
    seed: r.seed,
    configuration: r.config,
    horizon: p.step,
    target: p.target,
    prediction: p.prediction,
    lower80: p.lo80,
    upper80: p.hi80,
    lower95: p.lo95,
    upper95: p.hi95,
    interval_method: p.method,
    status: p.status,
    publication: p.publication,
    actual_release: p.release ?? target?.release,
    actual,
    signed_error: error,
    absolute_error: error === null ? null : Math.abs(error),
    inside80: inside(actual, p.lo80, p.hi80),
    inside95: inside(actual, p.lo95, p.hi95),
    evaluation_run: ev?.id,
    suite: ev?.suite,
    origin_digest: ev?.origins,
    qualification: ev ? qualify(ev) : "No unique matching evaluation",
    eligible: ev?.rows.length,
    candidate: ev?.counts.candidate,
    failed: ev?.counts.failed,
    mae: ev?.metrics.mae,
    rmse: ev?.metrics.rmse,
    mase: ev?.metrics.mase,
    bias: ev?.metrics.bias,
    naive_run: b?.id,
    naive_mae: b?.metrics.mae,
    reduction_pct: ev ? advantage(ev, b) : null,
    evaluation_policy: "Retrospective latest vintage, expanding windows",
    actual_policy:
      r.kind === "forecast"
        ? "Publication after issuance, revisions separate"
        : "Stored historical outcome, may be revised",
    limitations:
      "Matched archive rows are context, not fitted feature rows. Signed error = prediction minus actual. No guarantee of future performance.",
  };
}
