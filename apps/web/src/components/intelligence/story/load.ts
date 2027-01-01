import { cache } from "react";
import { getIndicator, getGdp } from "@/lib/api";
import { deriveGdp } from "@/lib/gdp";
import { CONFIGS } from "@/lib/indicators";
import { iso } from "@/components/overview/pulse-data";
import { codes, type Code, type Obs } from "@/components/research/math";
import { validHistory } from "@/components/research/validation";
import { readHistory } from "../life/data";
import { encode } from "../life/pack";
import type { Book } from "./model";

async function official(k: Code) {
  if (k === "wpi") return [];
  if (k === "gdp") {
    const g = await getGdp();
    return g.ok
      ? deriveGdp(g.data).map((r) => ({
          base: g.data.baseYear,
          period: iso(r.n),
          level: r.level,
          rate: r.growthOfficial,
          release: r.releaseKey,
        }))
      : [];
  }
  const m = await getIndicator(k, CONFIGS[k].apiQuery);
  return m.ok
    ? m.data.observations.map((r) => ({
        base: m.data.baseYear,
        period: r.period,
        level: r.index,
        rate: r.rate,
        release: r.rateSource?.releaseKey,
      }))
    : [];
}
function compact({
  period,
  value,
  base,
  unit,
  kind,
  classification,
  release,
  published,
  source,
}: Obs) {
  return {
    period,
    value,
    base,
    unit,
    kind,
    classification,
    release,
    published,
    source,
  };
}
export const load = cache(async function load() {
  return Promise.all(
    codes.map(async (code) => {
      const [a, rows] = await Promise.all([
        readHistory(code).catch(() => null),
        official(code).catch(() => []),
      ]);
      const archive =
        a?.status === 200 &&
        validHistory(a.body, code) &&
        a.body.history.at(-1)?.kind === "official current"
          ? a.body
          : null;
      const history = archive?.history ?? [];
      const map = new Map(rows.map((x) => [x.period, x]));
      const rates: Book["rates"] = {},
        originals: Book["originals"] = {};
      for (const o of history) {
        const r = map.get(o.period);
        if (
          o.kind === "official current" &&
          r &&
          r.base === o.base &&
          r.level === o.value &&
          r.release === o.release &&
          r.rate !== null &&
          Number.isFinite(r.rate)
        )
          rates[o.period] = r.rate;
        if (
          o.divisor !== null ||
          o.original !== o.value ||
          o.original_base !== o.base
        )
          originals[o.period] = [o.original, o.original_base, o.divisor];
      }
      return {
        packed: encode({
          code,
          history: history.map(compact),
          revisions: archive?.revisions.map(compact) ?? [],
        }),
        rates,
        originals,
        sectors:
          archive?.sectors
            .filter((o) =>
              history.some(
                (h) =>
                  h.period === o.period &&
                  h.release === o.release &&
                  h.unit === o.unit,
              ),
            )
            .map((x) => ({
              period: x.period,
              name: x.series.split(".").at(-3)!,
              value: x.value,
            })) ?? [],
        delayed:
          rows.some((r) => r.period > (history.at(-1)?.period ?? "")) ||
          !!(
            rows.length &&
            history.length &&
            rates[history.at(-1)!.period] == null
          ),
        missingRates: code !== "wpi" && !rows.length,
      };
    }),
  );
});
export type Payload = Awaited<ReturnType<typeof load>>;
