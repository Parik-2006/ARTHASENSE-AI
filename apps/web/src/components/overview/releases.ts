import type { Headline } from "@/lib/api";

// The API validates the shape first. Reject impossible calendar dates and
// failed checks rather than inferring a new release from an old schedule.
export function nextRelease(rows: Headline[], today: string) {
  return rows
    .filter(({ next_release: date, check_status }) => {
      if (!date || date < today || check_status === "failed") return false;
      const day = date.slice(0, 10);
      const time = Date.parse(day);
      return (
        Number.isFinite(time) &&
        new Date(time).toISOString().slice(0, 10) === day
      );
    })
    .sort((a, b) => a.next_release!.localeCompare(b.next_release!))[0];
}
