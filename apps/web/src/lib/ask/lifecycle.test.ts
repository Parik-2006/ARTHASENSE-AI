import { it, expect } from "vitest";
import { publicationErrors } from "@/components/forecasting/studio/rules";
import type { Point } from "@/components/research/math";
const at = "2026-01-15T00:00:00Z";
function row(extra: Partial<Point> = {}): Point {
  return {
    origin: "2025-12-01",
    target: "2026-01-01",
    step: 1,
    prediction: 5,
    actual: 7,
    lo80: null,
    hi80: null,
    lo95: null,
    hi95: null,
    method: null,
    status: "published",
    publication: "2026-02-12T00:00:00Z",
    release: "first",
    error: null,
    ...extra,
  };
}
it.each([
  ["verified first release", {}, 2],
  ["target reached only", { status: "pending" }, null],
  ["missing actual", { actual: null }, null],
  ["zero actual", { actual: 0 }, 5],
  ["prior release", { publication: "2026-01-01" }, null],
  ["excluded mismatch", { status: "excluded" }, null],
  ["preliminary unclassified", { status: "preliminary" }, null],
  ["verified revision", { status: "revised" }, 2],
  ["missing vintage", { release: null }, null],
  ["ambiguous time", { publication: at }, null],
  ["missing timestamp", { publication: null }, null],
  ["unqualified", { status: "unknown" }, null],
  ["invalid timestamp", { publication: "invalid" }, null],
] as const)("%s", (_, extra, result) => expect(publicationErrors([row(extra)], at)).toEqual([result]));
it("rejects duplicate releases", () => expect(publicationErrors([row(), row()], at)).toEqual([null, null]));
it("preserves multiple revisions", () =>
  expect(
    publicationErrors(
      [
        row(),
        row({ release: "r1", status: "revised", actual: 4 }),
        row({ release: "r2", status: "revised", actual: 5 }),
      ],
      at,
    ),
  ).toEqual([2, 1, 0]));
