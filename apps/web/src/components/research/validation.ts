import type { History, Run, Obs, Code } from "./math";
const date = (s: unknown) =>
  typeof s === "string" &&
  /^\d{4}-\d\d-01$/.test(s) &&
  Number.isFinite(Date.parse(s));
const safe = (x: unknown) => x === null || Number.isFinite(x);

export function validHistory(body: unknown, code: Code): body is History {
  const h = body as History | undefined;
  const observation = (o: Obs) =>
    o &&
    date(o.period) &&
    o.base === (code === "cpi" ? "2024" : "2022-23") &&
    o.frequency === (code === "gdp" ? "quarterly" : "monthly") &&
    Number.isFinite(o.value) &&
    o.value > 0 &&
    Number.isFinite(o.original) &&
    typeof o.series === "string" &&
    typeof o.source === "string" &&
    o.source.startsWith("https://api.mospi.gov.in/api/") &&
    typeof o.release === "string" &&
    !/^synthetic/i.test(o.release);
  return (
    !!h &&
    typeof h.snapshot === "string" &&
    [h.history, h.revisions, h.sectors].every(
      (list) => Array.isArray(list) && list.every(observation),
    ) &&
    h.history.some((o) => o.kind === "official current") &&
    h.history.every((o, i) => !i || h.history[i - 1].period < o.period) &&
    new Set(h.sectors.map((o) => o.period + "-" + o.series)).size ===
      h.sectors.length
  );
}
export function validRuns(body: unknown): body is Run[] {
  if (!Array.isArray(body)) return false;
  return body.every(
    (r: Run) =>
      r &&
      Number.isSafeInteger(r.id) &&
      typeof r.model === "string" &&
      r.config != null &&
      r.metrics &&
      r.counts &&
      Array.isArray(r.inputs) &&
      r.inputs.length > 0 &&
      ["forecast", "backtest"].includes(r.kind) &&
      Array.isArray(r.rows) &&
      r.rows.every(
        (p) =>
          p &&
          date(p.origin) &&
          date(p.target) &&
          p.origin < p.target &&
          Number.isFinite(p.prediction) &&
          [p.lo80, p.lo95, p.hi80, p.hi95, p.actual, p.error].every(safe) &&
          (p.lo80 == null || p.hi80 == null || p.lo80 <= p.hi80) &&
          (p.lo95 == null || p.hi95 == null || p.lo95 <= p.hi95) &&
          (r.kind !== "backtest" ||
            (p.actual != null && p.error != null && p.step === r.horizon)) &&
          (p.status !== "pending" || (p.actual === null && p.error === null)),
      ),
  );
}
