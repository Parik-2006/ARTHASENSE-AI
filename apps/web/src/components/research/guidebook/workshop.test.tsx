// @vitest-environment jsdom
import { it, expect, afterEach, vi } from "vitest";
import { cleanup, render, fireEvent, screen } from "@testing-library/react";
import { Steps } from "./journey";
import { Numbers } from "./numbers";
import { Workshop } from "./workshop";
import { useChoice } from "../ui";
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});
function hit(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}
it("moves stage focus with the keyboard", () => {
  const pick = vi.fn();
  render(<Steps list={["A", "B"]} i={0} set={pick} title="test" />);
  const [x, y] = screen.getAllByRole("button");
  fireEvent.keyDown(x, { key: "ArrowRight" });
  expect(pick).toHaveBeenCalledWith(1);
  expect(document.activeElement).toBe(y);
  fireEvent.keyDown(y, { key: "Home" });
  expect(document.activeElement).toBe(x);
});
it("suppresses undefined percentage change and resets", () => {
  render(<Numbers />);
  fireEvent.change(screen.getByLabelText("Earlier value"), {
    target: { value: "0" },
  });
  expect(screen.getByRole("alert")).toBeTruthy();
  hit("Reset numbers");
  expect(screen.getByText("10%")).toBeTruthy();
});
it("keeps amounts browser-local", () => {
  render(<Numbers />);
  hit("Buying power");
  fireEvent.change(screen.getByLabelText("Amount (₹)"), {
    target: { value: "89721" },
  });
  expect(
    location.href +
      JSON.stringify(localStorage) +
      JSON.stringify(sessionStorage),
  ).not.toContain("89721");
});
it("drops legacy monetary parameters on public selection changes", () => {
  function Switch() {
    const { change } = useChoice();
    return <button onClick={() => change({ model: "ets" })}>Switch</button>;
  }
  history.replaceState(null, "", "/?amount=89721&indicator=cpi");
  render(<Switch />);
  hit("Switch");
  expect(location.search).toBe("?indicator=cpi&model=ets");
});
it("converts a price increase into real purchasing power", () => {
  render(<Numbers />);
  hit("Buying power");
  fireEvent.change(screen.getByLabelText("Later index"), {
    target: { value: "125" },
  });
  expect(screen.getByText("₹800")).toBeTruthy();
});
it("reuses edited pairs when moving between metrics", () => {
  render(<Numbers />);
  hit("MAE");
  expect(screen.getByText("2", { selector: ".big" })).toBeTruthy();
  hit("Add an outlier");
  hit("RMSE");
  expect(
    (screen.getByLabelText("Prediction 3") as HTMLInputElement).value,
  ).toBe("150");
  hit("Bias");
  hit("Cancel opposite errors");
  expect(screen.getByText("0", { selector: ".big" })).toBeTruthy();
});
it("supports local lessons during API failure", () => {
  render(<Workshop />);
  hit("Learning playground");
  hit("5%");
  expect(screen.getByRole("status").textContent).toContain("Yes");
  hit("Future leakage");
  hit("February");
  expect(screen.getByRole("status").textContent).toContain("initial");
  fireEvent.click(screen.getByRole("checkbox"));
  expect(screen.getByRole("status").textContent).toContain("Invalid");
  hit("April");
  expect(screen.getByRole("status").textContent).toContain("revised");
  hit("Reset activity");
  expect(screen.getByRole("status").textContent).toContain("No January");
});
it("measures range membership inclusively", () => {
  render(<Numbers />);
  hit("Intervals");
  fireEvent.change(screen.getByRole("slider"), { target: { value: "0" } });
  expect(screen.getByText("1 of 5 inside")).toBeTruthy();
});
