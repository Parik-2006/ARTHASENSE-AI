import { expect, it } from "vitest";
import type { Headline } from "@/lib/api";
import { nextRelease } from "./releases";

function row(
  next_release: string | null,
  check_status: string | null = null,
): Headline {
  return {
    indicator: "CPI",
    period: "2025-10-01",
    base_year: "2024",
    check_status,
    retrieved_at: "2025-11-12",
    published_at: null,
    classification: null,
    checked_at: null,
    revised_periods: 0,
    next_release,
  };
}
it("omits failed, absent, past and impossible schedules", () => {
  expect(
    nextRelease(
      [
        row(null),
        row("2025-11-01"),
        row("2026-02-30"),
        row("2026-01-01", "failed"),
      ],
      "2025-12-01",
    ),
  ).toBeUndefined();
});
it("chooses the earliest scheduled day without assuming publication or reordering the source", () => {
  const rows = [row("2026-01-01"), row("2025-12-01")];
  const next = nextRelease(rows, "2025-12-01");
  expect(next).toBe(rows[1]);
  expect(next?.published_at).toBeNull();
});
