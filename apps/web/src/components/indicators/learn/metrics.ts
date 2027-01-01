import type { Row } from "./economics";
export const growth = (v: number, a?: number) =>
  a != null && a > 0 ? (v / a - 1) * 100 : null;
export function fiscal(rows: Row[]): Row[] {
  const totals = rows.flatMap((r) => {
    if (r.n % 12 !== 3) return [];
    const quarters = [0, 3, 6, 9].map(
      (i) => rows.find((x) => x.n === r.n + i)?.level,
    );
    return quarters.every((v) => v != null)
      ? [{ n: r.n, level: quarters.reduce<number>((a, v) => a + v!, 0) }]
      : [];
  });
  return totals.map((r) => ({
    ...r,
    rate: growth(r.level, totals.find((x) => x.n === r.n - 12)?.level),
    calculated: true,
  }));
}
export const contribution = (value: number, old: number, total: number) =>
  total > 0 ? ((value - old) * 100) / total : null;
export function movement(now: number, prior?: number) {
  return prior == null ? null : Math.sign(now - prior);
}
export function compare(w: Map<number, number>, c: Map<number, number>) {
  return [...w.keys()]
    .sort((a, b) => a - b)
    .flatMap((n) => {
      if (!c.has(n)) return [];
      const price = w.get(n)!,
        consumer = c.get(n)!;
      return [
        {
          n,
          price,
          consumer,
          gap: price - consumer,
          w: movement(price, w.get(n - 1)),
          c: movement(consumer, c.get(n - 1)),
        },
      ];
    });
}
