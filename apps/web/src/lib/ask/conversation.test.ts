import { it, expect } from "vitest";
import { converse, remember, type Turn } from "./conversation";
it("preserves a public topic across clarification and forgets private sessions", () => {
  let a: Turn[] = [];
  for (const q of ["GDP growth", "salary", "growth rate", "Show it as a chart"]) a = remember(a, converse(q, [], a));
  expect(a[0].plan.code).toBe("gdp");
  expect(a.some((x) => x.plan.intent === "private")).toBe(false);
  for (let i = 0; i < 12; i++) a = remember(a, converse("CPI", [], a));
  expect(a.length).toBe(8);
});
it("corrects a comparison and carries the selected model", () => {
  const first = converse("Compare CPI and WPI", [], []);
  const second = converse("Actually I meant CPI and IIP", [], [first]);
  expect(second.plan.other).toBe("iip");
  const model = converse("CPI xgboost forecast", [], []);
  expect(converse("How reliable is the model?", [], [model]).plan.model).toBe("xgboost");
});
