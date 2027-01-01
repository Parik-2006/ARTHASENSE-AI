import {
  annual,
  at,
  compatible,
  labels,
  show,
  type Series,
  type Reading,
} from "../life/math";
import { shift, ratio, type Code } from "@/components/research/math";
export const titles = {
  gdp: "Economic Growth",
  cpi: "Consumer Prices",
  wpi: "Wholesale Prices",
  iip: "Industrial Production",
};
export const measures = {
  gdp: "Annual economic growth",
  cpi: "Annual consumer inflation",
  wpi: "Annual wholesale inflation",
  iip: "Annual industrial growth",
};
const month = new Intl.DateTimeFormat("en-IN", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
export function date(k: Code, d: string) {
  if (k !== "gdp") return month.format(new Date(d + "T00:00:00Z"));
  return (
    ["Jan–Mar", "Apr–Jun", "Jul–Sep", "Oct–Dec"][(+d.slice(5, 7) - 1) / 3] +
    " " +
    d.slice(0, 4)
  );
}
export const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});
export const pct = (r: number | null) =>
  r === null ? "Unavailable" : show(r) + "%";
export const step = (k: Code) => (k === "gdp" ? 3 : 1);
export type Book = Series & {
  rates: Record<string, number>;
  originals: Record<string, [number, string, number | null]>;
  missingRates: boolean;
  delayed?: boolean;
  sectors?: { period: string; name: string; value: number }[];
};
export function rate(s: Book, x?: Reading) {
  return x ? (s.rates[x.period] ?? annual(s, x)) : null;
}
export function previous(s: Series, x: Reading) {
  const p = at(s, shift(x.period, -step(s.code)));
  return compatible(p, x) ? p : undefined;
}
export function compare(s: Book, a: string, b: string) {
  const x = at(s, a),
    y = at(s, b);
  const change =
    x && y && x.period < y.period && compatible(x, y)
      ? ratio(y.value, x.value)
      : null;
  return { s, x, y, change };
}
export function trend(k: Code, r: number | null, p: number | null) {
  const prices = k === "cpi" || k === "wpi",
    what = labels[k];
  if (r === null) return what + " cannot be assessed.";
  if (!r) return what + " held steady compared with a year earlier.";
  const action = r > 0 ? (prices ? "rose" : "grew") : "fell";
  if (p === null || !p)
    return what + " " + action + " compared with a year earlier.";
  if (p < 0 !== r < 0)
    return (
      what + (r > 0 ? " returned to growth." : " began falling year on year.")
    );
  const speed = Math.abs(r) - Math.abs(p);
  return (
    what +
    " " +
    action +
    (Math.abs(speed) < 1e-9
      ? " at the same annual rate."
      : speed > 0
        ? " faster."
        : " more slowly.")
  );
}
export function rates(s: Book) {
  const x = s.history.at(-1),
    p = x && previous(s, x),
    r = rate(s, x),
    prior = rate(s, p);
  return { x, p, r, prior, line: trend(s.code, r, prior) };
}
export function selection(v: string | null): Code {
  return v === "cpi" || v === "iip" || v === "wpi" ? v : "gdp";
}
