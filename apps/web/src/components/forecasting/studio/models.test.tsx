// @vitest-environment jsdom
import { expect, it, afterEach } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/react";
import { shift } from "@/components/research/math";
import { Models } from "./models";
afterEach(cleanup);
const history = Array.from({ length: 13 }, (_, i) => ({
  period: shift("2023-01-01", i),
  index: 100 + i,
}));
function example(model: string, series = history) {
  return render(
    <Models model={model} history={series} available={[]} code="cpi" />,
  );
}
it.each([
  ["naive", 112],
  ["snaive", 101],
  ["drift", 113],
  ["ets", 111.000244],
  ["arima", 1],
  ["sarima", 12],
  ["rf", 301 / 3],
  ["xgboost", 101],
] as const)("illustrates %s", (model, value) => {
  const el = example(model);
  expect(
    Number(
      el.container.querySelector(".demo > div:last-of-type b")?.textContent,
    ),
  ).toBeCloseTo(value, 3);
  expect(el.getByText(/Interactive illustrations/)).toBeTruthy();
});
it("resets the learning rate", () => {
  const el = example("xgboost");
  const rate = el.getByRole("slider") as HTMLInputElement;
  fireEvent.change(rate, { target: { value: "30" } });
  expect(rate.value).toBe("30");
  fireEvent.click(el.getByText("Reset example"));
  expect(rate.value).toBe("50");
});
it("withholds seasonal comparisons on short series", () => {
  expect(
    example("sarima", history.slice(1)).getByText(/unavailable/),
  ).toBeTruthy();
});
it("does not splice a time gap", () => {
  expect(
    example(
      "drift",
      history.filter((_, i) => i !== 3),
    ).getByText(/consecutive/),
  ).toBeTruthy();
});
