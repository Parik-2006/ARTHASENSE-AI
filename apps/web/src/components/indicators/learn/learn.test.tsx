// @vitest-environment jsdom
import { it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import {
  basket,
  common,
  compatible,
  explain,
  heat,
  pair,
  parts,
  scope,
  sectors,
  since,
  stamp,
  type Story,
} from "./economics";
import { Money, Production, Engines } from "./activities";
import { History } from "./history";
import { remember } from "./experience";
afterEach(() => {
  cleanup();
  localStorage.clear();
});
const a = { n: 2024 * 12, level: 100, rate: 2 },
  b = { n: a.n + 1, level: 125, rate: 1 };
const story: Story = { id: "cpi", base: "2024", rows: [a, b], groups: [] };
it("separates the cost and inverse purchasing power", () =>
  expect(basket("1000", a, b)).toEqual({
    later: 1250,
    earlier: 800,
    change: 25,
  }));
it("supports same dates", () => expect(basket("100", a, a)?.change).toBe(0));
it("handles deflation", () =>
  expect(basket("100", a, { ...b, level: 80 })?.earlier).toBe(125));
it.each(["0", "1.234", "-2", "Infinity", "1e3", "", "2,50", "10000000001"])(
  "rejects %s",
  (s) => expect(basket(s, a, b)).toBeNull(),
);
it("rejects reversed dates and missing observations", () => {
  expect(basket("1", b, a)).toBeNull();
  expect(basket("1", a, { ...b, level: null })).toBeNull();
  expect(basket("1", a)).toBeNull();
});
it("isolates base and overlap", () => {
  expect(compatible([a], [b], "2024", "2012")).toEqual([b]);
  expect(compatible([a, b], [b], "2024", "2024")).toEqual([
    { ...a, back: true },
    b,
  ]);
});
it("never treats a slowing economy as contraction", () => {
  const row = { ...b, n: a.n + 3 };
  expect(explain("gdp", row, a)).toContain("Growth slowed");
  expect(explain("gdp", row, a)).toContain("higher");
  expect(explain("gdp", { ...row, rate: -2 }, a)).toContain("lower");
  expect(explain("gdp", { ...row, rate: 0 }, a)).toContain("unchanged");
  expect(explain("gdp", b, a)).not.toContain("slowed");
});
const groups = ["total", ...parts].map((key, i) => ({
  key,
  label: key,
  rows: [{ ...a, level: i ? 100 : 800 }],
}));
it("excludes total and uses only compatible parts", () => {
  const result = sectors(groups, a.n);
  expect(result).toHaveLength(8);
  expect(result[0].share).toBe(12.5);
  expect(sectors(groups.slice(1), a.n)[0].share).toBeNull();
  expect(sectors(groups.slice(0, -1), a.n)[0].share).toBeNull();
  expect(sectors(groups, b.n)[0].share).toBeNull();
  expect(sectors([...groups, groups[2]], a.n)[0].share).toBeNull();
});
it("matches shared months, including zero but excluding missing", () => {
  const rows = pair(
    [a, b],
    [
      { ...a, rate: 0 },
      { ...b, rate: null },
    ],
  );
  expect(common(rows)).toEqual([{ ...a, peer: 0 }]);
  expect(common(pair([a], [b]))).toEqual([]);
});
it("uses calendar windows across gaps", () =>
  expect(scope([a, b, { ...b, n: a.n + 12 }], 12)).toHaveLength(2));
it("maps activity colors without equating missing and zero", () =>
  expect([0, 2, -2, null].map(heat)).toEqual([
    "flat",
    "up",
    "down",
    "missing",
  ]));
it("saves only public fields", () => {
  expect(remember(story, localStorage)).toContain("First");
  expect(remember(story, localStorage)).toContain("No newer");
  expect(JSON.parse(localStorage.getItem("artha.study.cpi")!)).toEqual({
    base: "2024",
    ...b,
  });
});
it("detects actual revisions and new periods", () => {
  expect(since(story, { ...stamp(story), level: 121 })).toContain("Updated");
  expect(since(story, { base: "2024", ...a })).toContain("1 newer");
  expect(since(story, { base: "2024", ...a, n: a.n - 1 })).toContain("2 newer");
  expect(since(story, { base: "2012", ...a })).toContain("Base changed");
});
it("does not replace newer evidence with older snapshots", () => {
  remember(story, localStorage);
  expect(remember({ ...story, rows: [a] }, localStorage)).toContain("older");
  expect(remember(story, localStorage)).toContain("No newer");
});
it("updates and clears a local amount", () => {
  render(<Money story={story} />);
  expect(screen.getByText("₹1,250.00")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Starting amount (₹)"), {
    target: { value: "" },
  });
  expect(screen.getByRole("alert")).toBeTruthy();
  fireEvent.click(screen.getByText("Reset example"));
  expect(screen.getByText("₹800.00")).toBeTruthy();
  expect(localStorage.length).toBe(0);
});
it("changes a selected GVA industry", () => {
  render(
    <Engines story={{ ...story, id: "gdp", groups }} n={a.n} pick={() => {}} />,
  );
  fireEvent.click(screen.getByText("Mining"));
  expect(screen.getByText(/Mines extract/)).toBeTruthy();
});
it("exposes missing sectors and partial years", () => {
  render(
    <Production story={{ ...story, id: "iip" }} n={a.n} pick={() => {}} />,
  );
  expect(screen.getByText(/Sector series unavailable/)).toBeTruthy();
  expect(
    screen.getByLabelText("Mar 2024 Unavailable").hasAttribute("disabled"),
  ).toBe(true);
});
it("supports chart selection, table and reset", () => {
  let n = 0;
  render(
    <History
      story={story}
      selected={a.n}
      onPick={(v) => {
        n = v;
      }}
    />,
  );
  fireEvent.click(screen.getByLabelText("Next observation"));
  expect(n).toBe(b.n);
  fireEvent.click(screen.getByText("Level"));
  expect(screen.getByText("125 points")).toBeTruthy();
  fireEvent.click(screen.getByText("Reset"));
  expect(screen.getByText("Annual %").getAttribute("aria-pressed")).toBe(
    "true",
  );
});
