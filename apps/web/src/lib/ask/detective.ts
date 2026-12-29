import { shift } from "@/components/research/math";
import { step, type Evidence } from "./evidence";
export function investigate(points: Evidence[], p: Evidence) {
  const stride = step(p.code),
    rows = points.filter((x) => x.period <= p.period);
  if (
    !rows.length ||
    rows.at(-1)?.id !== p.id ||
    rows.some(
      (x, i) =>
        x.code !== p.code ||
        x.metric !== p.metric ||
        x.source.baseYear !== p.source.baseYear ||
        x.unit !== p.unit ||
        x.frequency !== p.frequency ||
        !Number.isFinite(x.value) ||
        (i > 0 && x.period <= rows[i - 1].period),
    )
  )
    return null;
  const lookup = new Map(rows.map((r) => [r.period, r]));
  const prior = (x: Evidence) => lookup.get(shift(x.period, -stride));
  const change = (x: Evidence) => {
    const before = prior(x);
    return before ? x.value - before.value : null;
  };
  const moves = rows.flatMap((x) => {
    const delta = change(x);
    return delta === null ? [] : [{ x, delta }];
  });
  const byValue = [...rows].sort((a, b) => a.value - b.value);
  const candidates = rows.filter((x) => x.period <= shift(p.period, -2 * stride));
  const closest =
    candidates.length >= (stride === 3 ? 8 : 4)
      ? candidates.sort(
          (a, b) => Math.abs(a.value - p.value) - Math.abs(b.value - p.value) || b.period.localeCompare(a.period),
        )[0]
      : undefined;
  return {
    start: rows[0],
    n: rows.length,
    low: byValue[0],
    high: byValue.at(-1)!,
    delta: change(p),
    previous: prior(p),
    biggest: moves.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0],
    closest,
    next: closest ? lookup.get(shift(closest.period, stride)) : undefined,
    rank: (100 * rows.filter((x) => x.value <= p.value).length) / rows.length,
  };
}
