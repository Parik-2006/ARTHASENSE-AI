import { it, expect } from "vitest";
import type { Obs } from "./math";
import { asPublished } from "./vintage";
const a = {
  value: 126.3,
  published: "2026-11-30T16:00:00+05:30",
  retrieved: "2026-12-02",
} as Obs;
const b = { ...a, value: 127.4, published: "2026-12-28T16:00:00+05:30" };
it("uses only known publication dates through the requested IST day", () => {
  expect(asPublished([b, a], "2026-11-29")).toBeUndefined();
  expect(asPublished([b, a], "2026-11-30")).toBe(a);
  expect(asPublished([a, b], "2026-12-28")).toBe(b);
});
it("withholds unknown and ambiguous changes and incompatible units", () => {
  for (const x of [
    { published: null },
    { published: a.published },
    { unit: "other" },
    { series: "other" },
  ])
    expect(asPublished([a, { ...b, ...x }], "2026-12-30")).toBeUndefined();
});
