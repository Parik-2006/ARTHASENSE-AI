// @vitest-environment jsdom
import { render, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { History, Run, Obs, Point } from "@/components/research/math";
import { Experience } from "./experience";
import {
  collect,
  matching,
  toggle,
  indicators,
  methods,
  cost,
  preview,
  primary,
  horizon,
  type Model,
  type Stock,
} from "./records";
import { help } from "./meaning";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("../studio/follow", () => ({ Follow: () => null }));
afterEach(cleanup);
const origin = "2025-10-01",
  target = "2026-04-01";
const obs = {
  period: origin,
  series: "index",
  unit: "points",
  base: "2024",
  kind: "official current",
  value: 100,
  release: "original",
} as Obs;
const archive: History = {
  snapshot: "snap",
  history: [
    { ...obs, release: "revision", value: 102 },
    { ...obs, period: "2025-11-01", release: "new", value: 103 },
  ],
  revisions: [obs],
  sectors: [],
};
const point = {
  origin,
  target,
  step: 6,
  prediction: 105.1234,
  lo80: 100,
  hi80: 110,
  lo95: null,
  hi95: null,
  status: "pending",
  actual: null,
} as Point;
function run(model: Model, p: Partial<Point> = {}): Run {
  return {
    id: methods.indexOf(model) + 1,
    model,
    horizon: 6,
    rows: [{ ...point, ...p }],
    cutoff: origin,
    inputs: ["original"],
    kind: "forecast",
    state: "completed",
    snapshot: "abc",
    issued: "2025-12-01",
  } as Run;
}
const stocks: Stock[] = indicators.map((code) =>
  collect(
    code,
    archive,
    methods.map((m) => run(m, code === "gdp" ? { step: 2 } : {})),
  ),
);
it("uses the original release despite a revision and a later official month", () => {
  const p = preview(stocks[2])!;
  expect(p.start).toBe(100);
  expect(p.revised).toBe(102);
  expect(p.latestValue).toBe(103);
  expect(p.change).toBeCloseTo(5.1234, 9);
  expect(cost(50000, p)).toBeCloseTo(52561.7);
  expect(cost(100, p, p.bounds![1])).toBe(110);
});
it.each([
  { step: 1 },
  { target: origin },
  { origin: target },
  { status: "resolved" },
  { actual: 105 },
  { prediction: 0 },
])("rejects incompatible or resolved steps %j", (patch) =>
  expect(collect("cpi", archive, [run("ets", patch)]).estimates).toHaveLength(
    0,
  ),
);
it("does not substitute the revised level for a missing release", () =>
  expect(
    collect("cpi", { ...archive, revisions: [] }, [run("ets")]).estimates,
  ).toHaveLength(0));
it("does not turn a test into a forecast", () =>
  expect(
    collect("cpi", archive, [{ ...run("rf"), kind: "backtest" }]).estimates,
  ).toEqual([]));
it("never averages unrelated models or duplicated records", () => {
  const [a, b, c] = stocks[0].estimates;
  expect(matching([a, b, b, { ...c, group: "other" }])).toEqual([a, b]);
  expect(matching([a, stocks[1].estimates[1]])).toHaveLength(1);
});
it("keeps quarter lengths distinct from months", () => {
  expect(horizon("gdp", 6)).toBe(2);
  expect(preview(stocks[3])?.model).toBe("naive");
  expect(collect("gdp", archive, [run("rf")]).estimates).toHaveLength(0);
});
it("preserves selection order and allows an empty list", () => {
  expect(toggle(["rf", "ets"], "rf")).toEqual(["ets"]);
  expect(toggle(["rf"], "rf")).toEqual([]);
  expect(primary).toHaveLength(7);
  expect(methods.every((m) => help[m].length === 2)).toBe(true);
});
it("keeps draft and applied matrix separate on repeated selection", () => {
  const ui = render(<Experience stocks={stocks} />);
  const results = () => ui.container.querySelectorAll("[data-cell]");
  const apply = ui.getByText("Show predictions →") as HTMLButtonElement;
  expect(apply.disabled).toBe(true);
  const groups = ui.container.querySelectorAll("fieldset");
  fireEvent.click(ui.getAllByText("Select all")[0]);
  fireEvent.click(ui.getAllByText("Select all")[1]);
  expect(results()).toHaveLength(0);
  fireEvent.click(apply);
  expect(results()).toHaveLength(28);
  fireEvent.click(groups[0].querySelectorAll("button")[3]);
  expect(results()).toHaveLength(0);
  fireEvent.click(groups[1].querySelectorAll("button")[0]);
  fireEvent.click(apply);
  expect(results()).toHaveLength(18);
  expect(
    ui.container.querySelector("[data-cell^=gdp],[data-cell$=xgboost]"),
  ).toBeNull();
  fireEvent.click(ui.getAllByText("Clear")[0]);
  expect(apply.disabled).toBe(true);
  expect(results()).toHaveLength(0);
});
it("renders only the fixed price series and recalculates without persisting", () => {
  const ui = render(<Experience stocks={[stocks[0]]} fixed="cpi" />);
  expect(ui.container.querySelectorAll(".fp>section")).toHaveLength(4);
  expect(ui.container.querySelectorAll("[data-cell]")).toHaveLength(1);
  fireEvent.change(ui.getByRole("textbox"), { target: { value: "50000" } });
  expect(ui.container.textContent).toContain("52,561.70");
  fireEvent.change(ui.getByRole("textbox"), { target: { value: "-1" } });
  expect(ui.container.textContent).not.toMatch(/52,561.70|NaN|Infinity/);
  expect(location.href).not.toContain("50000");
});

it("rejects duplicate forecast steps and ambiguous input vintages", () => {
  const r = run("rf");
  expect(
    collect("cpi", archive, [{ ...r, rows: [point, point] }]).estimates,
  ).toHaveLength(0);
  expect(
    collect("cpi", archive, [{ ...r, inputs: ["revision", "original"] }])
      .estimates,
  ).toHaveLength(0);
});
