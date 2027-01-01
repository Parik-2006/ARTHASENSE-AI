import { compatible, type Reading } from "../life/math";
import { shift } from "@/components/research/math";
export function travel(
  history: Reading[],
  from?: string | null,
  to?: string | null,
  now = Date.now(),
) {
  const month = new Date(now + 19800000).toISOString().slice(0, 7);
  const valid = history
    .filter(
      (r) =>
        r.period >= "2025-12-01" &&
        /^\d{4}-(0[1-9]|1[0-2])-01$/.test(r.period) &&
        r.period.slice(0, 7) < month &&
        // Older official releases include the series and vintage but no release time.
        (r.published
          ? Date.parse(r.published) <= now
          : r.kind === "official current" && !!r.release && !!r.source) &&
        !!r.base &&
        !!r.unit &&
        compatible(r, r),
    )
    .sort((a, b) => a.period.localeCompare(b.period));
  const earlier = (b: Reading) =>
    valid.filter((a) => a.period < b.period && compatible(a, b));
  const last = [...valid].reverse().find((b) => earlier(b).length);
  if (!last) return null;
  const group = valid.filter((r) => compatible(r, last));
  const b = group.find((r, i) => i > 0 && r.period === to) ?? last;
  const left = earlier(b);
  const a = left.find((r) => r.period === from) ?? left[0];
  const right = group.filter((r) => r.period > a.period);
  const shortcuts = [1, 3, 6, 12].flatMap((n) => {
    const start = shift(b.period, -n);
    return left.some((r) => r.period === start)
      ? [{ start, label: n === 12 ? "1Y" : n + "M" }]
      : [];
  });
  return {
    a,
    b,
    left,
    right,
    shortcuts,
    all: [group[0].period, last.period] as const,
  };
}
