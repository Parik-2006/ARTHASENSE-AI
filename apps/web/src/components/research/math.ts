import { fiscalQuarterOf } from "@/lib/gdp";
import { monthNumber } from "@/lib/indicator";

export const codes = ["gdp", "cpi", "wpi", "iip"] as const;
export type Code = (typeof codes)[number];
export type Obs = {
  series: string;
  period: string;
  value: number;
  original: number;
  unit: string;
  original_base: string;
  base: string;
  frequency: string;
  source: string;
  release: string;
  published: string | null;
  retrieved: string;
  classification: string | null;
  kind: string;
  divisor: number | null;
};
export type History = {
  history: Obs[];
  revisions: Obs[];
  sectors: Obs[];
  snapshot: string;
};
export type Point = {
  origin: string;
  target: string;
  step: number;
  prediction: number;
  actual: number | null;
  lo80: number | null;
  hi80: number | null;
  lo95: number | null;
  hi95: number | null;
  method: string | null;
  status: string;
  publication: string | null;
  release: string | null;
  error: number | null;
};
export type Run = {
  id: number;
  model: string;
  version: string;
  suite: string;
  horizon: number;
  snapshot: string;
  origins: string | null;
  start: string | null;
  cutoff: string | null;
  issued: string;
  kind: string;
  state: string;
  seed: number | null;
  counts: Record<string, number>;
  config: string;
  metrics: Record<string, number | null>;
  rows: Point[];
  inputs: string[];
};
export type Data = {
  heads?: {
    indicator: string;
    period: string;
    value: number;
    base_year: string;
  }[];
  code: Code;
  archive: History;
  runs: Run[];
};
export const unit = (code: Code) =>
  code === "gdp" ? "₹ crore" : "index points";
export const fmt = (x?: number | null) =>
  x == null || !Number.isFinite(x)
    ? "—"
    : x.toLocaleString("en-IN", { maximumFractionDigits: 4 });
export function ratio(a: number, b: number) {
  return b === 0 ? null : (100 * (a - b)) / b;
}
export function shift(date: string, n: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}
export function fy(d: string) {
  const { quarter, fiscalYear } = fiscalQuarterOf(monthNumber(d));
  return "Q" + quarter + " FY" + fiscalYear.replace("-", "–");
}
export function project(
  start: number,
  rate: number,
  step: number,
  freq: number,
) {
  if (
    ![start, rate, step, freq].every(Number.isFinite) ||
    start <= 0 ||
    rate <= -100 ||
    rate > 100 ||
    step < 0 ||
    !Number.isInteger(step) ||
    ![4, 12].includes(freq) ||
    step > freq * 10
  )
    throw Error("Invalid projection inputs");
  const result = start * Math.pow(1 + rate / 100, step / freq);
  if (!Number.isFinite(result)) throw Error("Projection overflow");
  return result;
}
export function power(amount: number, start: number, end: number) {
  return amount >= 0 && start > 0 && end > 0 ? (amount * start) / end : null;
}
export function number(s: string) {
  return /^-?\d{1,12}(\.\d{1,6})?$/.test(s) ? Number(s) : NaN;
}
export function qualify(r: Run) {
  const n = r.rows.length;
  if (
    r.kind !== "backtest" ||
    r.state !== "completed" ||
    r.metrics.mae == null ||
    n < 5 ||
    n !== r.counts.eligible ||
    r.counts.failed !== 0 ||
    r.counts.successful !== n ||
    r.counts.attempted !== n ||
    r.counts.candidate !== n ||
    !r.origins
  )
    return "Insufficient";
  return n < 12 ? "Indicative" : "Rankable";
}
export function comparable(a: Run, b: Run) {
  return (
    a.suite === b.suite &&
    a.horizon === b.horizon &&
    a.seed === b.seed &&
    a.snapshot === b.snapshot &&
    a.origins === b.origins &&
    a.rows.length === b.rows.length &&
    a.rows.every(
      (p, i) =>
        p.origin === b.rows[i].origin &&
        p.target === b.rows[i].target &&
        p.actual === b.rows[i].actual,
    )
  );
}
export const nasQuarterly =
  "https://api.mospi.gov.in/api/nas/getNASData?base_year=2022-23&series=Current&frequency_code=Quarterly&indicator_code=5&limit=100&page=1";
export const nasJson = nasQuarterly.replace("&limit=", "&Format=JSON&limit=");
export function csv(rows: object[]) {
  const objects: Record<string, unknown>[] = rows.map((row) => {
    const r = row as Record<string, unknown>;
    return r.source === nasQuarterly
      ? { ...r, source: nasJson, originalSource: r.source }
      : r;
  });
  const cols = Array.from(new Set(objects.flatMap((r) => Object.keys(r))));
  const cell = (x: unknown) =>
    '"' +
    (typeof x === "string" && /^\s*[=+@-]/.test(x) ? "'" : "") +
    String(x ?? "").replaceAll('"', '""') +
    '"';
  return [
    cols.map(cell).join(","),
    ...objects.map((r) => cols.map((k) => cell(r[k])).join(",")),
  ].join("\r\n");
}
export function download(name: string, rows: object[]) {
  const url = URL.createObjectURL(
    new Blob(["\ufeff" + csv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
