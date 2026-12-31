import { monthNumber } from "@/lib/indicator";
import { seriesPrecision } from "@/lib/calc-explain";
import { annual, type Reading } from "../life/math";
import { decode } from "../life/pack";
import { previous, rate, type Book } from "./model";
import type { Payload } from "./load";
import type { Series } from "@/components/overview/pulse-data";

export function unpack(data: Payload) {
  return data.map(({ packed, ...rest }) => ({ ...decode(packed), ...rest }));
}
export function record(s: Book, x: Reading) {
  const prior = previous(s, x),
    official = s.rates[x.period] ?? null,
    calculated = annual(s, x);
  const headline = rate(s, x);
  return {
    indicator: s.code,
    ...x,
    official,
    calculated,
    headline,
    method:
      official !== null
        ? "Published"
        : calculated !== null
          ? "Calculated"
          : "Unavailable",
    previousPeriod: prior?.period ?? null,
    previousLevel: prior?.value ?? null,
    previousRate: rate(s, prior),
    version: x.release,
    revisions: s.revisions.filter((r) => r.period === x.period).length,
    original: s.originals[x.period]?.[0] ?? x.value,
    originalBase: s.originals[x.period]?.[1] ?? x.base,
    divisor: s.originals[x.period]?.[2] ?? null,
  };
}
export function overview(s: Book): Series {
  const current = s.history.filter((x) => x.kind === "official current"),
    x = current.at(-1);
  const evidence = x && record(s, x);
  return {
    key: s.code,
    source: s.code === "wpi" ? "OEA via MoSPI" : "MoSPI · NSO",
    base: x?.base ?? "",
    digits: seriesPrecision(current.map((r) => r.value)),
    failed: !x,
    calculated: evidence?.method === "Calculated",
    evidence,
    delayed: s.missingRates || s.delayed,
    rows: current.map((o) => ({
      n: monthNumber(o.period),
      level: o.value,
      rate: rate(s, o),
      calculated: s.rates[o.period] == null,
    })),
  };
}
export function breakdown(rows: { name: string; value: number }[]) {
  const total = rows.find((x) => x.name === "total")?.value,
    items = rows.filter((x) => x.name !== "total");
  if (
    !total ||
    total <= 0 ||
    items.length !== 8 ||
    new Set(items.map((x) => x.name)).size !== 8 ||
    items.some((x) => x.value <= 0) ||
    Math.abs(items.reduce((a, x) => a + x.value, 0) - total) > 5
  )
    return [];
  return items.map((x) => ({ ...x, share: (100 * x.value) / total }));
}
