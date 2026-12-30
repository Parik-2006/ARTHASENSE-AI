// @vitest-environment jsdom
import { vi, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { checkPublication, RecordView } from "../forecasting/studio/follow";
import { lookup } from "../forecasting/studio/actions";
import { Retry } from "./retry";
import { compareVisit } from "./preferences";
import { indiaDay, dailySpec } from "./daily";
import type { Series } from "../intelligence/life/math";
const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("../forecasting/studio/actions", () => ({ lookup: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const item = { id: 148, code: "iip" as const, target: "2026-12-01" };
it("shares a pending check but requests current evidence on the next visit", async () => {
  vi.mocked(lookup).mockResolvedValue(null);
  const first = checkPublication(item);
  expect(checkPublication({ ...item })).toBe(first);
  await first;
  await checkPublication(item);
  expect(lookup).toHaveBeenCalledTimes(2);
});
it("retries after unavailable evidence without resolving the forecast", async () => {
  vi.mocked(lookup)
    .mockRejectedValueOnce(new Error("unavailable"))
    .mockResolvedValue(null);
  render(<RecordView item={item} />);
  fireEvent.click(await screen.findByText("Retry status"));
  await screen.findByText("Retry status");
  expect(lookup).toHaveBeenCalledTimes(2);
  expect(screen.queryByText(/absolute error/)).toBeNull();
});
it("refreshes research in place without resetting the selected query", () => {
  window.history.replaceState(null, "", "/methodology?lesson=learn#workshop");
  render(<Retry label="Retry" />);
  fireEvent.click(screen.getByText("Retry"));
  expect(refresh).toHaveBeenCalledOnce();
  expect(location.search + location.hash).toBe("?lesson=learn#workshop");
});
it("compares reference dates independently of input order or retrieval time", () => {
  const reading = (m: number) => ({
    period: "2026-0" + m + "-01",
    value: 100 + m,
    base: "2024",
    unit: "points",
    kind: "official current",
    source: "test",
    release: "test",
    classification: null,
    published: null,
  });
  const data: Series = {
    code: "cpi",
    history: [reading(3), reading(1), reading(2)],
    revisions: [],
  };
  const raw = JSON.stringify([{ ...data, history: [reading(2), reading(1)] }]);
  const result = compareVisit([data], raw);
  expect(result.lines).toHaveLength(1);
  expect(result.next[0].history.at(-1)?.value).toBe(103);
  expect(compareVisit([data], JSON.stringify(result.next)).lines).toEqual([]);
  expect(data.history[0].value).toBe(103);
});
it("rotates at IST midnight on leap day and year boundaries", () => {
  for (const date of ["2024-02-28", "2024-02-29", "2026-12-31"]) {
    const midnight = Date.parse(date + "T18:30:00Z");
    const last = indiaDay(midnight - 1);
    expect(indiaDay(midnight)).toBe(last + 1);
    expect(dailySpec(last).code).not.toBe(dailySpec(last + 1).code);
  }
});
