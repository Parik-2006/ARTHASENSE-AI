import { codes } from "../research/math";
import { update, type Series } from "../intelligence/life/math";
import type { Ref } from "../forecasting/studio/follow";
export const resumeKey = "artha.resume.v1",
  visitKey = "artha.visit.v1",
  watchKey = "artha.forecasts.v1",
  flag = "artha.study.follow.";
export const preferenceKeys = [
  resumeKey,
  visitKey,
  watchKey,
  "artha.study.brief.v1",
  ...codes.flatMap((k) => [flag + k, "artha.study." + k]),
];
export function destination(path: string) {
  return /^\/(?:indicators\/(?:gdp|wpi|iip|cpi)|forecasting(?:\/(?:gdp|wpi|iip|cpi|comparison|challenge))?|methodology|report-card|intelligence)$/.test(
    path,
  )
    ? path
    : "";
}
export function list(raw: string | null): unknown[] {
  try {
    const a = JSON.parse(raw ?? "[]");
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}
export function watches(raw: string | null): Ref[] {
  const seen = new Set<string>();
  return list(raw)
    .flatMap((x) => {
      const { code, id, target } = (x ?? {}) as Ref;
      if (
        typeof code !== "string" ||
        typeof id !== "number" ||
        typeof target !== "string"
      )
        return [];
      const key = [code, id, target].join("/");
      if (
        !codes.includes(code) ||
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        typeof target !== "string" ||
        !/^\d{4}-(0[1-9]|1[0-2])-01$/.test(target) ||
        seen.has(key)
      )
        return [];
      seen.add(key);
      return [{ code, id, target }];
    })
    .slice(0, 160);
}
export function compareVisit(data: Series[], raw: string | null) {
  const old = list(raw),
    lines: string[] = [];
  let returning = false;
  const ordered = (series: Series) => ({
    ...series,
    history: series.history
      .slice()
      .sort((a, b) => a.period.localeCompare(b.period)),
  });
  const next = data.map(ordered).map((s) => {
    const found = old.find((x): x is Series => {
      const a = x as Series;
      return (
        a?.code === s.code &&
        Array.isArray(a.history) &&
        a.history.length > 0 &&
        a.history.length <= 12 &&
        a.history.every(
          (r) =>
            r &&
            typeof r.period === "string" &&
            /^\d{4}-(0[1-9]|1[0-2])-01$/.test(r.period) &&
            typeof r.base === "string" &&
            typeof r.unit === "string" &&
            Number.isFinite(r.value) &&
            r.value > 0,
        )
      );
    });
    const prev = found ? ordered(found) : undefined;
    if (prev) {
      returning = true;
      lines.push(
        ...update(s, prev).map((v) => s.code.toUpperCase() + " · " + v),
      );
    }
    const history =
      prev && (s.history.at(-1)?.period ?? "") < prev.history.at(-1)!.period
        ? prev.history
        : s.history;
    return {
      code: s.code,
      history: history.slice(-12).map(({ period, base, unit, value }) => ({
        period,
        base,
        unit,
        value,
      })),
    };
  });
  return { returning, lines, next };
}
