import { shift, unit } from "@/components/research/math";
import { step, type Evidence } from "./evidence";
export function verified(p: Evidence) {
  if (
    !p.proof.releaseKey ||
    !p.proof.retrievedAt ||
    !p.source.publisher ||
    !p.source.baseYear ||
    !Number.isFinite(p.value)
  )
    return false;
  if (
    p.unit !== (p.metric === "level" ? unit(p.code) : "%") ||
    p.frequency !== (p.code === "gdp" ? "quarterly" : "monthly")
  )
    return false;
  if (!p.source.seriesIds.some((id) => p.id === [id, p.period, p.metric, p.proof.releaseKey].join("/"))) return false;
  const d = p.derived;
  if (!d) return p.metric !== "change" && !(p.metric === "annual" && p.code === "wpi");
  return (
    p.metric !== "level" &&
    d.start > 0 &&
    d.end > 0 &&
    !!d.proof.retrievedAt &&
    !!d.proof.releaseKey &&
    d.from === shift(p.period, p.metric === "annual" ? -12 : -step(p.code)) &&
    Math.abs((d.end / d.start - 1) * 100 - p.value) < 1e-7
  );
}
export function movement(points: Evidence[]) {
  const current = points.at(-1),
    prior = points.at(-2);
  if (
    !current ||
    !prior ||
    prior.code !== current.code ||
    prior.source.baseYear !== current.source.baseYear ||
    prior.metric !== current.metric ||
    prior.period !== shift(current.period, -step(current.code))
  )
    return;
  const diff = current.value - prior.value;
  return {
    diff,
    direction: diff === 0 ? "unchanged" : diff > 0 ? "higher" : "lower",
    unit: current.metric === "level" ? current.unit : "percentage points",
    prior,
  };
}
export function trendMatch(points: Evidence[], focus: Evidence) {
  if (focus.code === "gdp") return;
  const rows = points.filter(
    (p) =>
      p.period <= focus.period &&
      p.code === focus.code &&
      p.metric === focus.metric &&
      p.source.baseYear === focus.source.baseYear,
  );
  const byDate = new Map(rows.map((x) => [x.period, x]));
  function vector(p: Evidence) {
    const a = byDate.get(shift(p.period, -2)),
      b = byDate.get(shift(p.period, -1));
    if (!a || !b) return;
    const first = b.value - a.value,
      second = p.value - b.value;
    return { first, second, spread: Math.abs(first - second) / 2 };
  }
  const now = vector(focus);
  if (!now) return;
  const choices = rows
    .filter((x) => x.period <= shift(focus.period, -4))
    .flatMap((x) => {
      const v = vector(x);
      return v ? [{ x, distance: Math.hypot(now.first - v.first, now.second - v.second), spread: v.spread }] : [];
    });
  if (choices.length < 4) return;
  const best = choices.sort((a, b) => a.distance - b.distance)[0];
  return { ...best, now, after: byDate.get(shift(best.x.period, 1)), n: choices.length };
}
