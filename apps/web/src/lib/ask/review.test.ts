import { it, expect } from "vitest";
import { issued, peers } from "./review";
import type { Run } from "@/components/research/math";
const r = {
  kind: "forecast",
  model: "naive",
  state: "completed",
  snapshot: "a",
  cutoff: "2025-01-01",
  horizon: 1,
  rows: [{ step: 1, prediction: 100, origin: "2025-01-01", target: "2025-02-01" }],
} as Run;
it("matches issued targets only across compatible snapshots and frequencies", () => {
  const all = issued([r, { ...r, model: "ets" }, { ...r, model: "arima", snapshot: "b" }], "cpi");
  expect(peers(all, all[0]).map((x) => x.r.model)).toEqual(["ets"]);
  expect(issued([r], "gdp")).toHaveLength(0);
  expect(issued([{ ...r, kind: "backtest" }], "cpi")).toHaveLength(0);
});
