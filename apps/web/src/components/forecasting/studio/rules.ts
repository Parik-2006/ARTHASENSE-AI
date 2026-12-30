import {
  comparable,
  qualify,
  shift,
  type Code,
  type Obs,
  type Run,
  type Point,
} from "@/components/research/math";
export const names = {
  xgboost: "XGBoost",
  rf: "Random Forest",
  naive: "Naive",
  snaive: "Seasonal Naive",
  drift: "Drift",
  ets: "ETS",
  arima: "ARIMA",
  sarima: "SARIMA",
};
export const models = Object.keys(names);
export const name = (id: string) => names[id as keyof typeof names] ?? id;
export const isML = (id: string) => id === "rf" || id === "xgboost";
export const directions = ["Higher", "Lower", "About the same"] as const;
export type Mode = "direction" | "value";
export type RoundSpec = { code: Code; model: string; h: number };
export type Dot = { date: string; value: number };
export type Round = RoundSpec & {
  token: string;
  history: Dot[];
  origin: string;
  target: string;
  base: string;
  size: number;
};
export const tolerance = (code: Code) =>
  code === "cpi" ? 0.005 : code === "gdp" ? 0.5 : 0.05;
export const direction = (v: number, last: number, t: number) =>
  Math.abs(v - last) <= t + 1e-10
    ? directions[2]
    : v > last
      ? directions[0]
      : directions[1];
export function validGuess(mode: Mode, guess: string) {
  return (
    typeof guess === "string" &&
    (mode === "direction"
      ? directions.some((x) => x === guess)
      : mode === "value" &&
        /^\d{1,9}(\.\d{1,6})?$/.test(guess) &&
        Number(guess) > 0)
  );
}
export function score(
  code: Code,
  mode: Mode,
  guess: string,
  last: number,
  prediction: number,
  actual: number,
) {
  if (
    !validGuess(mode, guess) ||
    ![last, prediction, actual].every(Number.isFinite)
  )
    return null;
  const t = tolerance(code);
  const observed = direction(actual, last, t),
    model = direction(prediction, last, t);
  const userError =
    mode === "direction"
      ? Number(guess !== observed)
      : Math.abs(Number(guess) - actual);
  const modelError =
    mode === "direction"
      ? Number(model !== observed)
      : Math.abs(prediction - actual);
  const gap = Math.abs(userError - modelError);
  const winner =
    gap <= t + 1e-10 ? "Tie" : userError < modelError ? "You" : "Model";
  return {
    guess,
    observed,
    model,
    userError,
    modelError,
    gap,
    winner,
    prediction,
    actual,
  };
}
export function eligible(code: Code, run: Run, history: Obs[]) {
  if (
    code === "gdp" ||
    run.suite !== "v4_linked" ||
    !models.includes(run.model) ||
    ![1, 3, 6, 12].includes(run.horizon) ||
    !run.snapshot ||
    !run.inputs.length ||
    qualify(run) !== "Rankable"
  )
    return false;
  const byDate = new Map(history.map((x) => [x.period, x]));
  const base = code === "cpi" ? "2024" : "2022-23";
  if (
    byDate.size !== history.length ||
    new Set(run.rows.map((p) => p.origin)).size !== run.rows.length
  )
    return false;
  let sum = 0;
  for (const p of run.rows) {
    const source = byDate.get(p.origin),
      target = byDate.get(p.target);
    if (
      !source ||
      !target ||
      source.base !== base ||
      target.base !== base ||
      source.frequency !== "monthly" ||
      target.frequency !== "monthly" ||
      !Number.isFinite(source.value) ||
      p.status !== "retrospective" ||
      p.step !== run.horizon ||
      p.target !== shift(p.origin, p.step) ||
      p.actual === null ||
      !Number.isFinite(p.actual) ||
      !Number.isFinite(p.prediction) ||
      p.actual !== target.value
    )
      return false;
    sum += Math.abs(p.prediction - p.actual);
  }
  return (
    run.metrics.mae != null &&
    Math.abs(sum / run.rows.length - run.metrics.mae) < 1e-7
  );
}
export function match(a: Run, b: Run) {
  return (
    a.model !== b.model &&
    comparable(a, b) &&
    a.start === b.start &&
    a.cutoff === b.cutoff
  );
}
export function windowAt(history: Obs[], end: string) {
  return history
    .filter((r) => r.period <= end)
    .slice(-18)
    .map((r) => ({ date: r.period, value: r.value }));
}
export function issued(r: Run, target: string) {
  if (
    r.kind !== "forecast" ||
    r.state !== "completed" ||
    !r.inputs.length ||
    !r.cutoff ||
    !r.snapshot
  )
    return [];
  return r.rows.filter(
    (p) =>
      p.origin === r.cutoff &&
      p.target === target &&
      p.target > p.origin &&
      Number.isFinite(p.prediction),
  );
}
export function eventError(p: Point, at: string) {
  return ["published", "revised"].includes(p.status) &&
    p.publication &&
    Date.parse(p.publication) > Date.parse(at) &&
    p.actual != null &&
    Number.isFinite(p.actual)
    ? Math.abs(p.prediction - p.actual)
    : null;
}

// The API identifies the series and classifies releases. Check chronology and
// reject ambiguous duplicate vintages before presenting a prospective error.
export function publicationErrors(rows: Point[], at: string) {
  const seen = new Set<string>();
  const duplicate = new Set<string>();
  for (const p of rows) {
    if (!p.release) continue;
    if (seen.has(p.release)) duplicate.add(p.release);
    seen.add(p.release);
  }
  return rows.map((p) => {
    if (!p.release || duplicate.has(p.release)) return null;
    return eventError(p, at);
  });
}
