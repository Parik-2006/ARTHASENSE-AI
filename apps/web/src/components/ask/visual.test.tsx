// @vitest-environment jsdom
import { expect, it, vi, afterEach } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/react";
import { Visual } from "./visual";
import { gdpSource } from "@/lib/forecast-meta";
import { evidence } from "@/lib/ask/evidence";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("connects adjacent fiscal quarters, breaks on a gap and inspects the keyboard selection", () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  const points = evidence(
    {
      code: "gdp",
      source: { ...gdpSource(null), baseYear: "2022-23" },
      rows: ["2024-04-01", "2024-07-01", "2025-01-01"].map((period, i) => ({
        period,
        index: 100 + i,
        rate: null,
        indexSource: { releaseKey: "fixture", retrievedAt: "2025-05-01", publishedAt: null },
        rateSource: null,
      })),
    },
    "level",
  );
  const { container, getByLabelText } = render(<Visual points={points} expanded detective={false} />);
  const chart = container.querySelector("svg")!;
  expect(chart.querySelector("polyline")?.getAttribute("points")?.split(" ")).toHaveLength(2);
  fireEvent.keyDown(chart, { key: "Home" });
  fireEvent.keyDown(chart, { key: "Enter" });
  expect((getByLabelText(/Explain this point/) as HTMLSelectElement).value).toBe("2024-04-01");
});
