// @vitest-environment jsdom
import { it, expect, afterEach } from "vitest";
import { render, cleanup, fireEvent } from "@testing-library/react";
import { codes, type Code } from "@/components/research/math";
import { Today } from "./today";
import { Travel } from "./travel";
import { Questions } from "./questions";
import { Briefing } from "./briefing";
import { trend, rate, rates, selection, compare, type Book } from "./model";
afterEach(cleanup);
function book(code: Code): Book {
  const history = ["2023-01-01", "2024-01-01", "2024-04-01"].map(
    (period, i) => ({
      period,
      value: [100, 112, 114][i],
      kind: "official current",
      unit: "index",
      base: "reference",
      release: "sample",
      published: null,
      classification: null,
      source: "https://example.org",
    }),
  );
  return {
    code,
    history,
    rates: { "2024-01-01": 11.9, "2024-04-01": 6.25 },
    missingRates: false,
    originals: {},
    revisions: [],
  };
}
const books = codes.map(book);
it.each([
  ["gdp", 3, 2, "grew faster"],
  ["gdp", -3, -4, "fell more slowly"],
  ["gdp", -2, 3, "began falling"],
  ["gdp", 1, -1, "returned to growth"],
  ["iip", -4, -2, "fell faster"],
  ["iip", 1, 2, "grew more slowly"],
  ["iip", 2, 2, "same annual rate"],
  ["cpi", 4, 6, "rose more slowly"],
  ["cpi", -3, -1, "fell faster"],
  ["wpi", 0, 3, "held steady"],
  ["wpi", 4, 3, "rose faster"],
  ["cpi", null, 3, "cannot be assessed"],
  ["iip", 2, null, "year earlier"],
] as const)("describes %s %s after %s", (k, r, p, t) =>
  expect(trend(k, r, p)).toContain(t),
);
it("matches an official rate, derives only with compatible observations and skips gaps", () => {
  const s = book("iip");
  expect(rate(s, s.history[1])).toBe(11.9);
  s.rates = {};
  expect(rate(s, s.history[1])).toBe(12);
  expect(rate(s, s.history[0])).toBeNull();
  expect(rates(s).prior).toBeNull();
  s.history[0].base = "other";
  expect(rate(s, s.history[1])).toBeNull();
});
it("rejects reversed, identical and missing quarterly dates", () => {
  for (const [a, b] of [
    ["2023-01-01", "2023-03-01"],
    ["2024-04-01", "2023-01-01"],
    ["2020-01-01", "2024-01-01"],
  ])
    expect(compare(books[0], a, b).change).toBeNull();
  expect(selection("iip")).toBe("iip");
  expect(selection("bad")).toBe("gdp");
});
it("uses annual rates, distinct definitions and live consumer basket amounts", () => {
  const ui = render(<Today books={books} initial="gdp" />);
  for (const [i, name] of [
    "produced in India",
    "households commonly buy",
    "wholesale prices of goods",
    "industrial output",
  ].entries()) {
    fireEvent.click(ui.container.querySelectorAll(".econTabs button")[i]);
    expect(ui.container.textContent).toContain(name);
    expect(ui.getByRole("slider").getAttribute("aria-valuetext")).toContain(
      "6.25%",
    );
    if (i === 1) expect(ui.container.textContent).toContain("1,062.50");
  }
  fireEvent.click(ui.container.querySelectorAll(".econTabs button")[0]);
  expect(ui.container.textContent).toContain("-5.65 percentage points");
  fireEvent.change(ui.getByRole("slider"), { target: { value: "0" } });
  expect(ui.container.textContent).toContain("Historical");
  expect(ui.getByRole("slider").getAttribute("aria-valuetext")).toContain("11.9%");
  fireEvent.click(ui.getByText("Latest reading"));
  fireEvent.change(ui.getByRole("combobox"), { target: { value: "level" } });
  expect(ui.getByRole("slider").getAttribute("aria-valuetext")).toContain(
    "114 ₹ crore",
  );
});
it("briefs four annual readings with no invented previous monthly reading", () => {
  const ui = render(<Briefing books={books} />);
  expect(ui.container.querySelectorAll(".econRow")).toHaveLength(4);
  expect(ui.getAllByText("No previous period")).toHaveLength(3);
  expect(ui.getByText("The bigger picture")).toBeTruthy();
});
it("links amounts and time selections while keeping invalid edits out of results", () => {
  const ui = render(<Travel books={books} />);
  expect(ui.container.textContent).toContain("1,140.00");
  fireEvent.click(ui.getByText("Same money"));
  expect(ui.container.textContent).toContain("877.19");
  fireEvent.change(ui.getByRole("textbox"), { target: { value: "-3" } });
  expect(ui.container.textContent).not.toMatch(/877.19|NaN|Infinity/);
  fireEvent.change(ui.getByLabelText("From"), {
    target: { value: "2024-04-01" },
  });
  expect(ui.getByRole("alert")).toBeTruthy();
});
it("starts with five closed questions and reveals ten", () => {
  const ui = render(<Questions />);
  expect(ui.container.querySelectorAll("details:not([open])")).toHaveLength(5);
  fireEvent.click(ui.getByText("Show more questions"));
  expect(ui.container.querySelectorAll("summary")).toHaveLength(10);
});
