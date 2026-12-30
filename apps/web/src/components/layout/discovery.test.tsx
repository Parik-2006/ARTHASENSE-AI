// @vitest-environment jsdom
import {
  cleanup,
  render,
  screen,
  fireEvent,
  act,
} from "@testing-library/react";
import { it, expect, vi, afterEach } from "vitest";
import { Discovery } from "./discovery";
import { Desk } from "./desk";
import { discovery, reveal } from "../forecasting/studio/actions";
vi.mock("../forecasting/studio/actions", () => ({
  discovery: vi.fn(),
  reveal: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  localStorage.clear();
});
const round = {
  day: 20000,
  spec: { code: "iip" as const, model: "rf", h: 1 },
  origin: "2024-04-01",
  target: "2024-05-01",
  start: 103,
  key: "test",
};
it("waits for a guess, then allows a retry if evidence is missing", async () => {
  vi.mocked(discovery).mockResolvedValue(round);
  vi.mocked(reveal).mockResolvedValue(null);
  render(<Discovery />);
  fireEvent.click(screen.getByText(/Try today/));
  const higher = await screen.findByText("Higher");
  expect(reveal).not.toHaveBeenCalled();
  fireEvent.click(higher);
  await screen.findByText(/Evidence unavailable/);
  expect(reveal).toHaveBeenCalledWith(
    round.spec,
    round.key,
    "direction",
    "Higher",
  );
  fireEvent.click(screen.getByText("Lower"));
  expect(reveal).toHaveBeenCalledTimes(2);
});
it("drops the previous question on waking after IST midnight", async () => {
  const clock = vi
    .spyOn(Date, "now")
    .mockReturnValue(Date.parse("2026-12-29T18:29:51Z"));
  vi.mocked(discovery).mockResolvedValue(round);
  render(<Discovery />);
  fireEvent.click(screen.getByText(/Try today/));
  await screen.findByText("Higher");
  clock.mockReturnValue(Date.parse("2026-12-29T18:30:01Z"));
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(screen.queryByText("Higher")).toBeNull();
});
it("keeps navigation available if saving fails", async () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("quota");
  });
  render(<Desk data={[]} />);
  await screen.findByText(/Saving unavailable/);
  expect(document.querySelector('a[href="/indicators/cpi"]')).toBeTruthy();
});
it("reflects another tab and removes only ArthaSense history", async () => {
  localStorage.setItem("unrelated", "keep");
  render(<Desk data={[]} />);
  await screen.findByText(/Follow an indicator/);
  fireEvent.click(screen.getByText("Follow CPI"));
  expect(localStorage.getItem("artha.study.follow.cpi")).toBe("1");
  localStorage.removeItem("artha.study.follow.cpi");
  act(() => {
    window.dispatchEvent(
      new StorageEvent("storage", { key: "artha.study.follow.cpi" }),
    );
  });
  expect(screen.getByText("Follow CPI")).toBeTruthy();
  fireEvent.click(screen.getByText(/Clear reading history/));
  expect(localStorage.length).toBe(1);
  expect(localStorage.getItem("unrelated")).toBe("keep");
});
