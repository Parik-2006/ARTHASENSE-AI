import type { Series, Reading } from "./math";
// Send common release metadata once per group of observations.
export function encode({ code, history, revisions }: Series) {
  const metadata: Omit<Reading, "period" | "value">[] = [];
  const ids = new Map<string, number>();
  const points = history.map(
    ({ period, value, ...rest }): [string, number, number] => {
      const key = JSON.stringify(rest);
      if (!ids.has(key)) {
        ids.set(key, metadata.length);
        metadata.push(rest);
      }
      return [period, value, ids.get(key)!];
    },
  );
  return { code, points, metadata, revisions };
}
export type Encoded = ReturnType<typeof encode>;
export function decode({ code, points, metadata, revisions }: Encoded): Series {
  return {
    code,
    revisions,
    history: points.map(([period, value, index]) => ({
      ...metadata[index],
      period,
      value,
    })),
  };
}
