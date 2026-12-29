import { it, expect } from "vitest";
import { age } from "./brief";
it("dates age in India without guessing publication", () => {
  expect(age("2026-01-01", Date.parse("2026-01-01T18:30Z"))).toBe("1 day since period start");
  expect(age("2026-02-01", Date.parse("2026-01-01"))).toBe("Age unknown");
  expect(age("?", 0)).toBe("Age unknown");
});
