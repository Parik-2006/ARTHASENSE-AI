// @vitest-environment jsdom
import {
  cleanup,
  render,
  screen,
  fireEvent,
  act,
} from "@testing-library/react";
import { it, expect, vi, afterEach } from "vitest";
import { indiaDay } from "./daily";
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
  day: indiaDay(Date.now()),
  spec: { code: "iip" as const, model: "rf", h: 1 },
  origin: "2024-04-01",
  target: "2024-05-01",
  start: 103,
  key: "test",
};
it("waits for a guess, then allows a retry if evidence is missing", async () => {
  vi.mocked(discovery).mockResolvedValue(round);
  vi.mocked(reveal).mockResolvedValue(null);
  render(<Discovery initial={round} />);
  const higher = await screen.findByText("Increased");
  expect(reveal).not.toHaveBeenCalled();
  fireEvent.click(higher);
  await screen.findByText(/Evidence unavailable/);
  expect(reveal).toHaveBeenCalledWith(
    round.spec,
    round.key,
    "direction",
    "Higher",
  );
  fireEvent.click(screen.getByText("Decreased"));
  expect(reveal).toHaveBeenCalledTimes(2);
});
it("drops the previous question on waking after IST midnight", async () => {
  const clock = vi
    .spyOn(Date, "now")
    .mockReturnValue(Date.parse("2026-12-29T18:29:51Z"));
  vi.mocked(discovery).mockResolvedValue(round);
  render(<Discovery />);
  fireEvent.click(screen.getByText(/Try today/));
  await screen.findByText("Increased");
  clock.mockReturnValue(Date.parse("2026-12-29T18:30:01Z"));
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(screen.queryByText("Increased")).toBeNull();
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

it("reveals verified levels only after submission and locks the completed practice round", async () => {
  vi.mocked(reveal).mockResolvedValue({
    actual: 105,
    observed: "Higher",
    guess: "Higher",
    model: "Lower",
    userError: 0,
    modelError: 1,
    gap: 1,
    winner: "You",
    prediction: 100,
    key: "test",
    run: 1,
    release: "test",
  });
  render(<Discovery initial={round} />);
  expect(screen.queryByText(/105 points/)).toBeNull();
  const guess = screen.getByText("Increased");
  fireEvent.click(guess);
  fireEvent.click(guess);
  await screen.findByText("Correct!");
  expect(screen.getByText(/from 103 to 105/)).toBeTruthy();
  expect(screen.queryByText("Increased")).toBeNull();
  expect(reveal).toHaveBeenCalledTimes(1);
});
it("keeps management available without a blank welcome card for corrupted history", async () => {
  localStorage.setItem("artha.visit.v1", "bad");
  localStorage.setItem("artha.resume.v1", "//external.invalid");
  render(<Desk data={[]} />);
  await screen.findByText(/Follow an indicator/);
  expect(screen.queryByText("Welcome back")).toBeNull();
  expect(screen.getByText(/Manage follows/)).toBeTruthy();
});
it("resumes only an allowed local destination", async () => {
  localStorage.setItem("artha.resume.v1", "/indicators/cpi");
  render(<Desk data={[]} />);
  await screen.findByText("Welcome back");
  expect(screen.getByText(/Continue exploring/).getAttribute("href")).toBe(
    "/indicators/cpi",
  );
});
