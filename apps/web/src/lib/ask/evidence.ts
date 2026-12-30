import { ratio, shift, unit, type Code } from "@/components/research/math";
import { type Observation, type Provenance } from "../indicator";
import type { SourceInfo } from "../source";
import { SERIES_OPTIONS } from "../series-options";
export type Metric = "level" | "annual" | "change";
export type Collection = { back?: Collection; code: Code; source: SourceInfo; rows: Observation[] };
export type Evidence = {
  id: string;
  code: Code;
  period: string;
  metric: Metric;
  frequency: "quarterly" | "monthly";
  value: number;
  unit: string;
  source: SourceInfo;
  proof: Provenance;
  derived?: { from: string; start: number; end: number; proof: Provenance };
};
export const step = (c: Code) => (c === "gdp" ? 3 : 1);
export function evidence({ code, source, rows }: Collection, metric: Metric): Evidence[] {
  if (
    source.baseYear !== (code === "gdp" ? "2022-23" : SERIES_OPTIONS[code][0].baseYear) ||
    !source.seriesIds[0]?.startsWith("mospi." + (code === "gdp" ? "nas" : code) + ".") ||
    !source.publisher
  )
    return [];
  const byDate = new Map(rows.map((r) => [r.period, r]));
  if (byDate.size !== rows.length) return [];
  const result: Evidence[] = [];
  for (const r of rows) {
    const { period } = r;
    if (!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(period) || (code === "gdp" && !/-(01|04|07|10)-/.test(period))) continue;
    const reported = metric === "annual" && code !== "wpi";
    const proof = reported ? r.rateSource : r.indexSource;
    let value = reported ? r.rate : r.index;
    if (
      !proof?.releaseKey ||
      !proof.retrievedAt ||
      value === null ||
      !Number.isFinite(value) ||
      (!reported && value <= 0)
    )
      continue;
    let derived: Evidence["derived"];
    if (metric === "change" || (metric === "annual" && !reported)) {
      const prior = byDate.get(shift(period, metric === "change" ? -step(code) : -12));
      if (!prior?.indexSource?.releaseKey || !prior.index || prior.index <= 0 || !Number.isFinite(prior.index))
        continue;
      derived = { from: prior.period, start: prior.index, end: value, proof: prior.indexSource };
      value = ratio(value, prior.index);
      if (value === null || !Number.isFinite(value)) continue;
    }
    const series = source.seriesIds[reported ? 1 : 0];
    if (series)
      result.push({
        code,
        metric,
        id: [series, period, metric, proof.releaseKey].join("/"),
        period,
        frequency: code === "gdp" ? "quarterly" : "monthly",
        value,
        unit: metric === "level" ? unit(code) : "%",
        proof,
        source,
        derived,
      });
  }
  return result.sort((a, b) => a.period.localeCompare(b.period));
}
export const registry = { reading: evidence, history: evidence, source: evidence, investigate: evidence };
export const topics = {
  cpi: "Inflation means the overall price level is rising. Consumer prices track a representative basket of household purchases. Your mix can differ.",
  wpi: "Wholesale prices track goods in bulk. They do not measure your household budget.",
  iip: "Industrial production tracks changes in factory, electricity and mining output. It leaves out most services.",
  gdp: "Real GDP measures the volume of domestic output at constant prices. Growth measures how that output changed.",
};
