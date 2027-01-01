import {
  deriveGdp,
  quarterLabel,
  quarterShort,
  type GdpResult,
} from "@/lib/gdp";
import { derive } from "@/lib/overview";
import { formatPeriod } from "@/lib/indicator";
import type { IndicatorBundle } from "@/lib/overview-data";
import type { ViewKey } from "@/lib/indicator-view";
import { seriesPrecision } from "@/lib/calc-explain";

export type Sample = {
  n: number;
  level: number | null;
  rate: number | null;
  calculated?: boolean;
};
export type Series = {
  key: ViewKey;
  source: string;
  base: string;
  rows: Sample[];
  calculated: boolean;
  failed: boolean;
  digits: number;
  delayed?: boolean;
  evidence?: ReturnType<
    typeof import("../intelligence/story/canonical").record
  >;
};
export const meanings = {
  gdp: "Real GDP growth",
  cpi: "Consumer inflation",
  wpi: "Wholesale inflation",
  iip: "Industrial growth",
};
export const step = (k: ViewKey) => (k === "gdp" ? 3 : 1);
export const iso = (n: number) =>
  Math.floor(n / 12) + "-" + String((n % 12) + 1).padStart(2, "0") + "-01";
export const period = (k: ViewKey, n: number) =>
  k === "gdp" ? quarterShort(n) : formatPeriod(iso(n));
export const num = (v: number, places = 2) =>
  v.toLocaleString("en-IN", { maximumFractionDigits: places });
export const pct = (v: number) => num(v) + "%";
export const delta = (v: number) => (v > 0 ? "+" : "") + num(v) + " pp";

export function currentSeries(
  bundles: IndicatorBundle[],
  gdp: GdpResult,
): Series[] {
  const result: Series[] = [
    {
      key: "gdp",
      source: "MoSPI · NSO",
      base: gdp.ok ? gdp.data.baseYear : "",
      failed: !gdp.ok && gdp.state === "error",
      calculated: false,
      digits: 2,
      rows: gdp.ok
        ? deriveGdp(gdp.data).map((r) => ({
            n: r.n,
            level: r.level,
            rate: r.growthOfficial,
          }))
        : [],
    },
  ];
  for (const b of bundles) {
    const seg = b.segments[0];
    const rows = seg && !b.error ? derive(seg.observations) : [];
    const calculated = b.rateKind === null;
    result.push({
      key: b.key,
      source: b.source.short,
      base: seg?.baseYear ?? "",
      calculated,
      failed: Boolean(b.error),
      digits: seriesPrecision(rows.map((x) => x.index)),
      rows: rows.map((r) => ({
        n: r.n,
        level: r.index,
        rate: calculated ? r.yoyCalc : r.rate,
      })),
    });
  }
  return result;
}
export function compareRate(s: Series, n: number) {
  const now = s.rows.find((x) => x.n === n)?.rate;
  const previous = s.rows.find((x) => x.n === n - step(s.key))?.rate;
  if (now == null || previous == null) return null;
  return {
    now,
    previous,
    change: now - previous,
    prior: period(s.key, n - step(s.key)),
  };
}
export function observation(s: Series, n: number) {
  const c = compareRate(s, n);
  const label = meanings[s.key];
  const value = s.rows.find((x) => x.n === n)?.rate;
  if (value == null)
    return label + " is unavailable for " + period(s.key, n) + ".";
  if (!c)
    return (
      label +
      " was " +
      pct(value) +
      " in " +
      period(s.key, n) +
      ". The preceding rate is unavailable."
    );
  const move =
    c.change === 0
      ? "held steady at " + pct(value)
      : (c.change > 0 ? "rose" : "fell") +
        " from " +
        pct(c.previous) +
        " to " +
        pct(value);
  return (
    label +
    " " +
    move +
    " between " +
    c.prior +
    " and " +
    period(s.key, n) +
    "."
  );
}

export type Dot = { n: number; v: number; second?: number };
export function points(s: Series, level: boolean, peer?: Series): Dot[] {
  if (peer && (s.key === "gdp" || peer.key === "gdp" || level)) return [];
  const other = new Map(peer?.rows.map((r) => [r.n, r.rate]));
  return s.rows.flatMap((r) => {
    const v = level ? r.level : r.rate;
    const second = other.get(r.n);
    if (v == null || (peer && second == null)) return [];
    return [{ n: r.n, v, second: second ?? undefined }];
  });
}
export function trend<T extends { n: number }>(
  data: T[],
  stride: number,
  x: (n: number) => number,
  y: (d: T) => number,
) {
  return data
    .map(
      (p, i) =>
        (i && p.n - data[i - 1].n === stride ? "L" : "M") + x(p.n) + "," + y(p),
    )
    .join(" ");
}

export const subjects = {
  gdp: "India’s economy",
  cpi: "Consumer prices",
  wpi: "Wholesale prices",
  iip: "Industrial production",
};

export function readingDate(key: ViewKey, n: number) {
  return key === "gdp"
    ? quarterLabel(n).split("(")[1].replace(")", "")
    : formatPeriod(iso(n), true);
}

export function explanation(key: ViewKey, level: boolean) {
  const rates = {
    gdp: "How fast India’s economy is growing.",
    cpi: "How prices are changing for everyday consumers.",
    wpi: "How prices are changing in wholesale markets.",
    iip: "How India’s industrial production is changing.",
  };
  const levels = {
    gdp: "The value of India’s output at constant prices.",
    cpi: "The cost of a basket of consumer goods and services relative to the base year.",
    wpi: "Wholesale prices relative to the base year.",
    iip: "Industrial output relative to the base year.",
  };
  return (level ? levels : rates)[key];
}

export function describeChange(
  key: ViewKey,
  c: ReturnType<typeof compareRate>,
) {
  if (!c) return null;
  const { now, previous, change } = c;
  const prices = key === "cpi" || key === "wpi";
  if (now === 0)
    return (
      subjects[key] +
      (prices ? " were" : " was") +
      " unchanged from a year ago."
    );
  if (now < 0) {
    if (prices) return subjects[key] + " fell compared with a year ago.";
    if (previous < 0 && change !== 0)
      return change > 0
        ? "The contraction eased."
        : "The contraction deepened.";
    return subjects[key] + " contracted.";
  }
  if (!prices && previous < 0) return subjects[key] + " returned to growth.";
  const subject = prices
    ? key === "wpi"
      ? "Wholesale inflation"
      : "Inflation"
    : key === "gdp"
      ? "Economic growth"
      : "Industrial growth";
  if (change === 0 || pct(now) === pct(previous))
    return subject + " held steady.";
  if (prices) return subject + (change > 0 ? " increased." : " eased.");
  return subject + (change > 0 ? " accelerated." : " slowed.");
}
