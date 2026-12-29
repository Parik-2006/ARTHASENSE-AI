import { expect, it } from "vitest";
import { planAnswers } from "./planner";
import { interpret } from "./query";
import { retrieve } from "./knowledge";
import { relative } from "./window";
it("separates tasks while isolating private input", () => {
  expect(
    planAnswers("What is GDP, how much did India grow last quarter, and what is the next forecast?", []).map(
      (a) => a.plan.intent,
    ),
  ).toEqual(["definition", "reading", "forecast"]);
  expect(planAnswers("Salary hike, and show GDP", []).map((a) => a.plan.intent)).toEqual(["private"]);
});
it("does not replace a sector with total output", () =>
  expect(interpret("manufacturing growth").intent).toBe("clarify"));
it("retrieves a lesson only by content", () => {
  expect(retrieve("rebasing")?.title).toBe("Base year");
  expect(retrieve("garbage", "cpi")).toBeUndefined();
});
it("resolves inclusive months and offsets", () => {
  expect(relative("last six months", "cpi", "2025-03-01")?.from).toBe("2024-10-01");
  expect(relative("three years ago", "gdp", "2025-04-01")?.end).toBe("2022-04-01");
});
