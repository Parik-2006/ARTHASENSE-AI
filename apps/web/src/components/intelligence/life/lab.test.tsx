// @vitest-environment jsdom
import { expect, it, afterEach } from "vitest";
import { render, fireEvent, cleanup, within } from "@testing-library/react";
import { Lab } from "./lab";
import { encode, decode } from "./pack";
import type { Reading, Series } from "./math";
afterEach(cleanup);
function setup() {
  const screen = render(<Lab data={[]} />);
  const click = (name: string) =>
    fireEvent.click(screen.getByRole("button", { name }));
  return { screen, click };
}
it("preserves source metadata through the wire format", () => {
  const x = {
    period: "2026-01-01",
    base: "2024",
    value: 111,
    release: "a",
  } as Reading;
  const s: Series = {
    code: "cpi",
    history: [x, { ...x, period: "2026-02-01", value: 112 }],
    revisions: [x],
  };
  expect(encode(s).metadata.length).toBe(1);
  expect(decode(encode(s))).toEqual(s);
});
it("clears salary without writing it to storage or the URL", () => {
  const { screen, click } = setup();
  const v = screen.getByLabelText("Monthly salary (₹)") as HTMLInputElement;
  fireEvent.change(v, { target: { value: "71823" } });
  expect(
    location.href +
      JSON.stringify(localStorage) +
      JSON.stringify(sessionStorage),
  ).not.toContain("71823");
  click("Clear values");
  expect(v.value).toBe("");
  expect(screen.queryByText("Download CSV")).toBeNull();
  click("Reset example");
  expect(
    (screen.getByLabelText("Monthly salary (₹)") as HTMLInputElement).value,
  ).toBe("50000");
});
it("supports custom category creation and removal", () => {
  const { screen, click } = setup();
  click("Lifestyle");
  click("Detailed");
  click("Add category");
  expect(screen.getByLabelText("Category 9")).toBeTruthy();
  click("Remove 9");
  expect(screen.queryByLabelText("Category 9")).toBeNull();
  click("Clear amounts");
  expect(screen.container.querySelector(".heroNum")?.textContent).toBe("₹0");
});
it("reverses then equalizes paths", () => {
  const { screen, click } = setup();
  click("Two futures");
  const read = () => screen.container.querySelector(".heroNum")?.textContent;
  const first = read();
  click("Swap paths");
  expect(read()).toBe("−" + first);
  click("Copy A to B");
  expect(read()).toBe("₹0");
});
it("does not fabricate a start when history is missing", () => {
  const { screen, click } = setup();
  click("Economy");
  expect(within(screen.container).queryByText("Download CSV")).toBeNull();
});
