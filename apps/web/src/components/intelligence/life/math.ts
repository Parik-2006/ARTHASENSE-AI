import {
  number,
  ratio,
  power,
  shift,
  fy,
  type Code,
  type Obs,
} from "@/components/research/math";
export type Reading = Pick<
  Obs,
  | "value"
  | "period"
  | "kind"
  | "unit"
  | "base"
  | "classification"
  | "release"
  | "published"
  | "source"
>;
export type Series = { code: Code; history: Reading[]; revisions: Reading[] };
export const labels = {
  cpi: "Consumer prices",
  wpi: "Wholesale prices",
  iip: "Industrial production",
  gdp: "Real GDP",
};
export const period = (code: Code, d: string) =>
  code === "gdp"
    ? fy(d)
    : new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      });
export const show = (v: number | null, d = 2) =>
  v === null || !Number.isFinite(v)
    ? "—"
    : v.toLocaleString("en-IN", { maximumFractionDigits: d });
export const cash = (v: number) =>
  (v < -0.004999999 ? "−" : "") + "₹" + show(Math.abs(v));
export function parse(s: string, min = 0, max = 1e9) {
  const n = number(s.trim());
  return n >= min && n <= max ? n : NaN;
}
export const rate = (s: string) => parse(s, -50, 50);
export const years = (s: string) =>
  Number.isInteger(parse(s, 0, 20)) ? Number(s) : NaN;
export function grow(start: number, r: number, n: number, f = 1) {
  if (
    ![start, r, n].every(Number.isFinite) ||
    start < 0 ||
    start > 1e12 ||
    r < -50 ||
    r > 50 ||
    ![1, 4, 12].includes(f) ||
    !Number.isInteger(n) ||
    n < 0 ||
    n > 20 * f
  )
    throw RangeError("Unsupported scenario");
  return start * (1 + r / 100) ** (n / f);
}
export const equivalent = (r: number, f: number) =>
  100 * ((1 + r / 100) ** (1 / f) - 1);
export function pay(s: number, g: number, i: number, n: number) {
  const nominal = grow(s, g, n),
    required = grow(s, i, n),
    real = nominal / grow(1, i, n);
  return {
    nominal,
    required,
    real,
    gap: nominal - required,
    annualReal: ratio(100 + g, 100 + i)!,
    change: ratio(real, s),
  };
}
export function basket(items: { amount: number; r: number }[], n: number) {
  const values = items.map((x) => grow(x.amount, x.r, n));
  const total = values.reduce((s, v) => s + v, 0),
    start = items.reduce((s, v) => s + v.amount, 0);
  return {
    values,
    total,
    annual: total * 12,
    delta: total - start,
    change: ratio(total, start),
  };
}
export function at(s: Series, date: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(date)) return;
  const key =
    s.code === "gdp"
      ? shift(date, -((Number(date.slice(5, 7)) - 1) % 3))
      : date;
  return s.history.find((x) => x.period === key);
}
export function compatible(a?: Reading, b?: Reading) {
  return (
    !!a &&
    !!b &&
    a.base === b.base &&
    a.unit === b.unit &&
    [a.value, b.value].every((x) => Number.isFinite(x) && x > 0)
  );
}
export function annual(s: Series, x: Reading) {
  const prev = at(s, shift(x.period, -12));
  return prev && compatible(prev, x) ? ratio(x.value, prev.value) : null;
}
export function cost(a: Reading, b: Reading, v: number) {
  if (!compatible(a, b) || !Number.isFinite(v) || v < 0) return null;
  return {
    later: (v * b.value) / a.value,
    power: power(v, a.value, b.value)!,
    change: ratio(b.value, a.value)!,
  };
}
export const yearRows = <T>(n: number, fn: (i: number) => T) =>
  Number.isInteger(n) && n >= 0 && n <= 20
    ? Array.from({ length: n + 1 }, (_, i) => fn(i))
    : [];
export function update(s: Series, previous: Series) {
  if (s.code !== previous.code) return [];
  const last = previous.history.at(-1),
    now = s.history.at(-1);
  if (!last || !now || now.period < last.period) return [];
  if (!compatible(last, now))
    return ["Series definition changed. Compare bases first."];
  const changes: string[] = [];
  if (now.period > last.period)
    changes.push("New observation · " + period(s.code, now.period));
  for (const r of s.history) {
    const old = previous.history.find((t) => t.period === r.period);
    if (old && compatible(old, r) && old.value !== r.value)
      changes.push(
        (s.revisions.some((t) => t.period === r.period && t.value === old.value)
          ? "Captured revision"
          : "Stored value changed") +
          " · " +
          period(s.code, r.period) +
          " · " +
          show(old.value) +
          " → " +
          show(r.value),
      );
  }
  return changes;
}
