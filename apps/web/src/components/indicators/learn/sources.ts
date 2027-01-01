import type { SeriesBundle } from "@/lib/series-data";
import type { IndicatorKey, Observation } from "@/lib/indicator";
import type { GdpResult, GvaResult } from "@/lib/gdp";
import { deriveGdp } from "@/lib/gdp";
import { derive } from "@/lib/overview";
import { compatible, pair, type Story, type Row } from "./economics";
export function national(gdp: GdpResult, gva: GvaResult): Story | null {
  if (!gdp.ok) return null;
  const base = gdp.data.baseYear;
  const rows = deriveGdp(gdp.data)
    .map((r) => ({
      n: r.n,
      level: r.level,
      rate: r.growthOfficial ?? r.yoyCalc,
      calculated: r.growthOfficial == null,
    }))
    .filter((r) => r.level != null || r.rate != null);
  const groups =
    gva.ok && gva.data.baseYear === base
      ? gva.data.industries.map((i) => ({
          key: i.key,
          label: i.label,
          rows: i.points.map((p) => ({
            n: p.n,
            level: p.level,
            rate: p.growth,
          })),
        }))
      : [];
  return rows.length ? { id: "gdp", base, rows, groups } : null;
}
export function monthly(
  id: IndicatorKey,
  bundles: SeriesBundle[],
  consumer: Observation[],
): Story | null {
  const primary = bundles[0];
  if (!primary?.result.ok || primary.option.role !== "current") return null;
  const { baseYear: base, observations } = primary.result.data;
  const convert = (obs: Observation[]): Row[] =>
    derive(obs)
      .map((r) => ({
        n: r.n,
        level: r.index,
        rate: id === "wpi" ? r.yoyCalc : (r.rate ?? r.yoyCalc),
        calculated: id === "wpi" || r.rate == null,
        status: r.sourceStatus,
      }))
      .filter((r) => r.level != null || r.rate != null);
  let rows = convert(observations);
  if (!rows.length) return null;
  if (id === "wpi")
    rows = pair(
      rows,
      derive(consumer).map((r) => ({ n: r.n, rate: r.rate, level: r.index })),
    );
  const older = bundles.find((b) => b.option.role === "back")?.result;
  const back =
    id === "cpi" && older?.ok && older.data.series === "back"
      ? compatible(
          convert(older.data.observations),
          rows,
          base,
          older.data.baseYear,
        ).filter((r) => r.back)
      : [];
  const groups =
    primary.sectors?.ok && primary.sectors.data.baseYear === base
      ? primary.sectors.data.sectors.map((g) => ({
          key: g.key,
          label: g.label,
          rows: convert(g.observations),
        }))
      : [];
  return { id, base, rows, back, groups };
}
