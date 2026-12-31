import { ratio, shift } from "@/components/research/math";
import { at, compatible, cost, parse, show, type Reading } from "../life/math";
import { type Book, rate, rupees, date } from "./model";

export const classification = "General WPI · All commodities";
export const parts = [
  [
    "Flour, sugar and ingredients",
    "Cooking energy",
    "Packaging",
    "Manufacturing and transportation",
  ],
  [
    "Fabric",
    "Dyeing and processing",
    "Labour and manufacturing",
    "Packaging and transportation",
  ],
  ["Paddy procurement", "Milling", "Packaging", "Transportation"],
  [
    "Upper material",
    "Rubber and sole materials",
    "Manufacturing",
    "Packaging and transportation",
  ],
];
export const examples = [
  [40, 15, 15, 30],
  [45, 15, 30, 10],
  [65, 15, 8, 12],
  [30, 25, 30, 15],
];
export function simulate(base: number[], values: number[]) {
  const sum = (a: number[]) => a.reduce((total, n) => total + n, 0);
  const original = sum(base),
    updated = sum(values);
  return {
    original,
    updated,
    difference: updated - original,
    change: ratio(updated, original),
  };
}
export function interval(s: Book, start: string, end: string, amount: string) {
  const a = at(s, start),
    b = at(s, end),
    v = parse(amount, 0.01);
  if (
    !a ||
    !b ||
    a.period !== start ||
    b.period !== end ||
    start >= end ||
    !compatible(a, b) ||
    !Number.isFinite(v)
  )
    return null;
  const result = cost(a, b, v)!;
  return {
    ...result,
    a,
    b,
    v,
    difference: result.later - v,
    direction: direction(result.change),
  };
}
export function latestPair(s: Book, x: Reading) {
  return (
    s.history.findLast((r) => r.period < x.period && compatible(r, x))
      ?.period ?? ""
  );
}
export function direction(r: number | null) {
  return r === null
    ? "Unavailable"
    : r > 0
      ? "↑ Increase"
      : r < 0
        ? "↓ Decrease"
        : "→ Unchanged";
}
export function annualExample(value: number, r: number | null) {
  if (
    !Number.isFinite(value) ||
    value <= 0 ||
    r === null ||
    !Number.isFinite(r)
  )
    return null;
  const change = (value * r) / 100;
  return { change, total: value + change };
}
export function question(w: number | null, c: number | null) {
  if (w === null || c === null)
    return "How do wholesale and household prices compare?";
  if (w < 0 && c > 0)
    return "Why are shop prices rising when wholesale prices fall?";
  if (w < 0 && c < 0) return "Are falling prices reaching households?";
  if (w === c)
    return w > 0
      ? "Are wholesale and household prices rising together?"
      : "How do the two baskets compare?";
  if (w > 0 && w > c) return "Why are wholesale prices rising faster?";
  if (c > 0 && c > w) return "Why are household prices rising faster?";
  return "How do wholesale and household prices compare?";
}
export function explainGap(w: number | null, c: number | null) {
  if (w === null || c === null)
    return "Both annual readings are needed for the same month.";
  if (c === w) return "Both annual rates were equal.";
  const gap = Math.abs(c - w);
  return (
    (c > w
      ? "Consumer inflation exceeded wholesale inflation"
      : "Wholesale inflation exceeded consumer inflation") +
    " by " +
    (gap < 0.005 ? "less than 0.01" : show(gap)) +
    (gap === 1 ? " percentage point." : " percentage points.")
  );
}
export function annualPair(s: Book, cpi: Book, month: string) {
  const w = rate(s, at(s, month)),
    c = rate(cpi, at(cpi, month));
  return { w, c, title: question(w, c), line: explainGap(w, c) };
}
export function fiscal(s: Book) {
  return s.history.flatMap((r) => {
    if (!r.period.endsWith("-04-01")) return [];
    const q = [0, 3, 6, 9].map((n) => at(s, shift(r.period, n)));
    return q.every((x) => compatible(x, r))
      ? [{ ...r, value: q.reduce((v, x) => v + x!.value, 0) }]
      : [];
  });
}
export function outputPair(a: Reading, b: Reading, annual: boolean) {
  if (!compatible(a, b) || a.period >= b.period) return null;
  const months =
    (+b.period.slice(0, 4) - +a.period.slice(0, 4)) * 12 +
    +b.period.slice(5, 7) -
    +a.period.slice(5, 7);
  const years = Math.floor(months / 12),
    quarters = (months % 12) / 3;
  const duration = [
    years ? years + " year" + (years === 1 ? "" : "s") : "",
    quarters ? quarters + " quarter" + (quarters === 1 ? "" : "s") : "",
  ]
    .filter(Boolean)
    .join(" and ");
  const difference = b.value - a.value;
  return {
    difference,
    change: ratio(b.value, a.value)!,
    per100: (100 * b.value) / a.value,
    seasonal: !annual && !!quarters,
    duration,
    widths: [a, b].map((r) => (100 * r.value) / Math.max(a.value, b.value)),
  };
}
export function lakh(v: number) {
  return Math.abs(v) < 1000
    ? "₹" + show(v) + " crore"
    : rupees.format(v / 100000) + " lakh crore";
}
export function yearLabel(r: Reading, annual: boolean) {
  return annual
    ? "FY" + r.period.slice(0, 4) + "–" + shift(r.period, 12).slice(2, 4)
    : date("gdp", r.period);
}

export function priceWords(label: string, r: number | null) {
  return (
    label +
    (r === null
      ? " inflation was unavailable"
      : r === 0
        ? " prices were unchanged year on year"
        : " prices were " +
          Math.abs(r).toFixed(2) +
          "% " +
          (r > 0 ? "higher" : "lower") +
          " than a year earlier")
  );
}
