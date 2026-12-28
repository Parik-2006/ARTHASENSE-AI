// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Methods } from "./methods";
import { Card } from "./card";
import { Scenarios } from "./scenarios";
import { Archive } from "./archive";
import { shift, type Data, type Obs } from "./math";
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});
const history: Obs[] = Array.from({ length: 14 }, (_, i) => ({
  period: shift("2024-01-01", i),
  value: 100 + i,
  original: 100 + i,
  kind: "official current",
  series: "test",
  frequency: "monthly",
  base: "2024",
  original_base: "2024",
  unit: "index",
  release: "test",
  retrieved: "2025-03-01",
  classification: null,
  published: null,
  divisor: null,
  source: "https://api.mospi.gov.in/api/cpi/getCPIData",
}));
const data: Data = {
  code: "cpi",
  archive: { history, snapshot: "example", sectors: [], revisions: [] },
  runs: [],
};
it("restores published example inputs without mutating the archive", () => {
  render(<Methods {...data} />);
  const input = screen.getByLabelText("Previous level") as HTMLInputElement;
  fireEvent.change(input, { target: { value: "0" } });
  expect(screen.getByRole("alert").textContent).toContain("positive");
  fireEvent.click(screen.getByText("Reset example"));
  expect(input.value).toBe("112");
  expect(history[12].value).toBe(112);
});
it("keeps absent evidence out of comparisons", () => {
  render(<Card {...data} />);
  expect(screen.getByText(/No qualifying evaluations/)).toBeTruthy();
  expect(screen.queryByText("Download benchmark data")).toBeNull();
});
it("rejects invalid starting dates and restores scenario assumptions", () => {
  window.history.replaceState(null, "", "/?start=2099-01-01&a=-100");
  const view = render(<Scenarios {...data} />);
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(screen.queryByText("Download scenario CSV")).toBeNull();
  fireEvent.click(screen.getByText("Reset assumptions"));
  view.rerender(<Scenarios {...data} />);
  expect(screen.getByText("Download scenario CSV")).toBeTruthy();
});
it("reports empty revisions separately from missing observations", () => {
  render(<Archive {...data} />);
  expect(screen.getByText(/No changed headline/)).toBeTruthy();
  expect(screen.getByText("Complete available history CSV (14)")).toBeTruthy();
});
