// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SiteHeader } from "./site-header";
import { ThemeToggle } from "./theme-toggle";
import { LoadingPanel } from "../ui/loading";
import { Table, Select, useChoice } from "../research/ui";
import { fmt } from "../research/math";
import { THEME_INIT_SCRIPT, THEME_STORAGE_KEY } from "@/lib/theme";
import { displayName, indiaStamp, seriesStyle } from "@/lib/presentation";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/forecasting/comparison",
}));

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
  localStorage.clear();
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.preference;
  delete document.documentElement.dataset.theme;
});

it("uses the system preference before hydration", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  Function(THEME_INIT_SCRIPT)();
  expect(document.documentElement.dataset.theme).toBe("dark");
});
it("persists an explicit choice and restores system tracking", () => {
  const media = Object.assign(new EventTarget(), { matches: true });
  vi.stubGlobal("matchMedia", () => media);
  render(<ThemeToggle />);
  const select = screen.getByLabelText("Appearance");
  fireEvent.change(select, { target: { value: "light" } });
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  Function(THEME_INIT_SCRIPT)();
  expect(document.documentElement.dataset.theme).toBe("light");
  fireEvent.change(select, { target: { value: "system" } });
  expect(document.documentElement.dataset.theme).toBe("dark");
  media.matches = false;
  media.dispatchEvent(new Event("change"));
  expect(document.documentElement.dataset.theme).toBe("light");
});
it("opens the active group and returns focus on Escape", () => {
  render(<SiteHeader />);
  const button = screen.getByRole("button", { name: "Forecasting" });
  fireEvent.click(button);
  const link = screen.getByRole("link", { name: "Model comparison" });
  expect(link.getAttribute("aria-current")).toBe("page");
  link.focus();
  fireEvent.keyDown(link, { key: "Escape" });
  expect(document.activeElement).toBe(button);
  expect(button.getAttribute("aria-expanded")).toBe("false");
});
it("names the mobile dialog and retains its destinations", () => {
  render(<SiteHeader />);
  const menu = screen.getByText("Menu").closest("button")!;
  const dialog = document.getElementById(menu.getAttribute("aria-controls")!)!;
  expect(dialog.getAttribute("aria-label")).toBe("Navigation");
  expect(dialog.querySelector('a[href="/report-card"]')).toBeTruthy();
});
it("maps offset instants to IST across midnight without shifting calendar dates", () => {
  expect(indiaStamp("2026-12-27T18:46:21.862691Z")).toBe(
    "28 Dec 2026, 12:16 AM IST",
  );
  expect(indiaStamp("2026-12-28")).toBe("28 Dec 2026");
  expect(indiaStamp(null)).toBe("—");
});
it("retains raw model IDs and readable fallback labels", () => {
  render(
    <Select label="Model" value="rf" options={["rf"]} onChange={() => {}} />,
  );
  expect(screen.getByText("Random Forest").getAttribute("value")).toBe("rf");
  expect(displayName("unverified_run")).toBe("unverified run");
});
it("distinguishes Indian grouping, missing and zero", () => {
  expect([fmt(8138585), fmt(null), fmt(0)]).toEqual(["81,38,585", "—", "0"]);
});
it("distinguishes prediction, actual and alternative paths by dash pattern", () => {
  expect(seriesStyle("Actual", 0).dash).toBeUndefined();
  expect(seriesStyle("Prediction", 1).dash).toBeTruthy();
  expect(seriesStyle("A", 1).dash).not.toBe(seriesStyle("B", 2).dash);
});
it("announces loading and provides an empty result message", () => {
  render(
    <>
      <LoadingPanel />
      <Table heads={["Period"]} rows={[]} />
    </>,
  );
  expect(screen.getByRole("status").textContent).toContain("Loading");
  expect(screen.getByText("No matching records.")).toBeTruthy();
});

it("exports the new assumption even before router transitions finish", () => {
  const download = vi.fn();
  function Choices() {
    const { q, change } = useChoice();
    return (
      <>
        <button onClick={() => change({ a: "10" })}>Update</button>
        <button onClick={() => download(q.get("a"))}>Export</button>
      </>
    );
  }
  window.history.replaceState(null, "", "?a=2");
  render(<Choices />);
  fireEvent.click(screen.getByText("Update"));
  fireEvent.click(screen.getByText("Export"));
  expect(download).toHaveBeenCalledWith("10");
  window.history.replaceState(null, "", "?a=2");
  fireEvent(window, new PopStateEvent("popstate"));
  fireEvent.click(screen.getByText("Export"));
  expect(download).toHaveBeenLastCalledWith("2");
});
