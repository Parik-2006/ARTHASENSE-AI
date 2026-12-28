import type { Comparison, LatestForecast, ForecastId } from "@/lib/forecasting";
import { matchingComparison } from "@/lib/forecast-evidence";
import { iso, step } from "./pulse-data";

export function preview(
  id: ForecastId,
  f: LatestForecast,
  comparison: Comparison | null,
) {
  const { run, items } = f;
  if (
    !run ||
    run.kind !== "forecast" ||
    run.status !== "completed" ||
    run.indicator !== id ||
    items.length !== run.horizon ||
    !items.length
  )
    return null;
  const origin = run.training_cutoff;
  const date = new Date(origin);
  if (!Number.isFinite(date.getTime())) return null;
  const n = date.getUTCFullYear() * 12 + date.getUTCMonth();
  if (
    iso(n) !== origin ||
    items.some(
      (p, i) =>
        p.step !== i + 1 ||
        p.origin_date !== origin ||
        p.target_date !== iso(n + step(id) * (i + 1)) ||
        !Number.isFinite(p.forecast),
    )
  )
    return null;
  const group = matchingComparison(comparison, run, run.horizon)?.groups[0];
  const model = group?.models.find((m) => m.model === run.model);
  const baseline = group?.models.find(
    (m) => m.model === "naive" && m.n_origins === group.n_origins,
  );
  return {
    key: id,
    origin: n,
    model: run.model,
    run: run.id,
    rows: items.map((p, i) => ({
      n: n + step(id) * (i + 1),
      v: p.forecast,
      band:
        p.lower_80 != null &&
        p.upper_80 != null &&
        p.lower_80 <= p.forecast &&
        p.forecast <= p.upper_80
          ? [p.lower_80, p.upper_80]
          : null,
    })),
    evidence:
      group && model
        ? {
            run: model.run_id,
            n: group.n_origins,
            start: group.evaluation_start,
            end: group.evaluation_end,
            mae: model.metrics.mae,
            naive: baseline?.metrics.mae ?? null,
            rankable: group.rankable && id !== "gdp",
          }
        : null,
  };
}
export type Preview = NonNullable<ReturnType<typeof preview>>;
