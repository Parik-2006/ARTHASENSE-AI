import {
  ratio,
  shift,
  type Code,
  type History,
  type Run,
} from "@/components/research/math";
import { eligible, names } from "../studio/rules";
import { date } from "@/components/intelligence/story/model";
import { fy } from "@/components/research/math";

export type Model = keyof typeof names;
export const indicators: Code[] = ["cpi", "wpi", "iip", "gdp"];
export const primary: Model[] = [
  "xgboost",
  "rf",
  "arima",
  "sarima",
  "ets",
  "drift",
  "snaive",
];
export const methods: Model[] = [...primary, "naive"];
export const durations = [1, 3, 6, 12];
export const labels = {
  cpi: "Everyday prices",
  wpi: "Wholesale prices",
  iip: "Industrial production",
  gdp: "Economic output",
};
export const period = (code: Code, d: string) =>
  code === "gdp" ? date(code, d) + " · " + fy(d) : date(code, d);
export const duration = (m: number) => m + " month" + (m === 1 ? "" : "s");
export const horizon = (code: Code, m: number) => (code === "gdp" ? m / 3 : m);
export const number = (v: number) =>
  v.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export const level = (code: Code, v: number) =>
  code === "gdp" ? "₹" + number(v) + " crore" : number(v);
export const percent = (v: number) => (v > 0 ? "+" : "") + number(v) + "%";
export const cost = (value: number, p: Estimate, estimate = p.value) =>
  (value * estimate) / p.start;
export function identify(code: Code, r: Run, target: string) {
  return [code, r.model, r.id, r.cutoff, target].join("/");
}
export type Estimate = {
  code: Code;
  model: Model;
  id: number;
  key: string;
  months: number;
  origin: string;
  target: string;
  start: number;
  latest: string;
  latestValue: number;
  revised: number | null;
  value: number;
  change: number;
  base: string;
  unit: string;
  group: string;
  issued: string;
  bounds: [number, number] | null;
  wide: [number, number] | null;
  method: string | null;
  test: { count: number; mae: number; id: number } | null;
};
export type Stock = {
  code: Code;
  estimates: Estimate[];
  failed: boolean;
  history: { date: string; value: number }[];
};
function interval(
  low: number | null,
  high: number | null,
  v: number,
): [number, number] | null {
  return low !== null && high !== null && low <= v && v <= high
    ? [low, high]
    : null;
}
// Resolve the exact release used for training, including superseded observations.
export function collect(code: Code, h: History, runs: Run[]): Stock {
  const latest = h.history.at(-1)!;
  const estimates: Estimate[] = [];
  const sources = [...h.history, ...h.revisions];
  const issued = runs
    .filter(
      (r) =>
        r.kind === "forecast" &&
        r.state === "completed" &&
        r.cutoff &&
        r.snapshot &&
        r.inputs.length,
    )
    .sort(
      (a, b) =>
        b.cutoff!.localeCompare(a.cutoff!) ||
        b.issued.localeCompare(a.issued) ||
        b.id - a.id,
    );
  for (const r of issued) {
    const model = methods.find((m) => m === r.model);
    const origin = r.cutoff!;
    const candidates = sources.filter(
      (o) => o.period === origin && r.inputs.includes(o.release),
    );
    const source = candidates[0];
    if (
      candidates.some(
        (o) => o.value !== source.value || o.release !== source.release,
      )
    )
      continue;
    const updated = h.history.find((o) => o.period === origin);
    if (
      !model ||
      !source ||
      !updated ||
      source.base !== latest.base ||
      source.unit !== latest.unit ||
      source.series !== latest.series ||
      source.kind !== "official current"
    )
      continue;
    for (const p of r.rows) {
      const months = p.step * (code === "gdp" ? 3 : 1);
      if (
        !Number.isInteger(p.step) ||
        r.rows.filter((other) => other.step === p.step).length !== 1 ||
        !durations.includes(months) ||
        p.step > r.horizon ||
        p.origin !== origin ||
        p.target !== shift(origin, months) ||
        p.target <= latest.period ||
        p.status !== "pending" ||
        p.actual !== null ||
        p.prediction <= 0 ||
        estimates.some((o) => o.model === model && o.months === months)
      )
        continue;
      const test = runs.find(
        (t) =>
          t.model === model &&
          t.version === r.version &&
          t.snapshot === r.snapshot &&
          t.horizon === p.step &&
          eligible(code, t, h.history),
      );
      const value = p.prediction;
      estimates.push({
        code,
        model,
        id: r.id,
        key: identify(code, r, p.target),
        months,
        origin,
        target: p.target,
        start: source.value,
        latest: latest.period,
        latestValue: latest.value,
        revised: updated.value !== source.value ? updated.value : null,
        value,
        change: ratio(value, source.value)!,
        base: source.base,
        unit: source.unit,
        group: JSON.stringify([
          code,
          origin,
          p.target,
          source.base,
          source.unit,
          source.release,
          source.value,
          r.snapshot,
        ]),
        issued: r.issued,
        bounds: interval(p.lo80, p.hi80, value),
        wide: interval(p.lo95, p.hi95, value),
        method: p.method,
        test: test
          ? { count: test.rows.length, mae: test.metrics.mae!, id: test.id }
          : null,
      });
    }
  }
  return {
    code,
    estimates,
    failed: false,
    history: h.history
      .filter((o) => o.kind === "official current")
      .slice(-18)
      .map((o) => ({ date: o.period, value: o.value })),
  };
}
export function preview(stock: Stock) {
  const options = stock.estimates;
  return (
    options.find(
      (o) =>
        o.months === 6 &&
        o.model === (stock.code === "gdp" ? "naive" : "sarima"),
    ) ??
    options.find((o) => o.months === 6) ??
    options[0]
  );
}
export type Choice = { codes: Code[]; models: Model[]; months: number };
export function find(
  stocks: Stock[],
  code: Code,
  model: Model,
  months: number,
) {
  return stocks
    .find((s) => s.code === code)
    ?.estimates.find((e) => e.model === model && e.months === months);
}
export function matching(list: Estimate[]) {
  const groups = new Map<string, Estimate[]>();
  for (const p of list) {
    const g = groups.get(p.group) ?? [];
    if (!g.some((o) => o.model === p.model)) g.push(p);
    groups.set(p.group, g);
  }
  return [...groups.values()].sort((a, b) => b.length - a.length)[0] ?? [];
}
export function toggle<T>(list: T[], item: T) {
  return list.includes(item) ? list.filter((v) => v !== item) : [...list, item];
}
export function link(p: Estimate, research = false) {
  const q = new URLSearchParams({
    model: p.model,
    horizon: String(horizon(p.code, p.months)),
  });
  if (research) q.set("view", "research");
  return "/forecasting/" + p.code + "?" + q;
}
