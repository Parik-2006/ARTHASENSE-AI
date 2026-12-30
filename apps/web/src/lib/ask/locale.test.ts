import { it, expect } from "vitest";
import { prompts } from "./locale";
import { interpret } from "./query";
import { assumptions } from "./future";
it.each(["kn", "hi"] as const)("resolves every %s translated starter", (lang) => {
  expect(prompts[lang]!.map((q) => interpret(q).intent)).toEqual([
    "reading",
    "reading",
    "history",
    "history",
    "investigate",
    "private",
    "forecast",
    "compare",
  ]);
});
it("handles mixed salary percentages locally", () => {
  expect(assumptions("Salary hike 7 percent ide, inflation 6 percent andre?").values).toMatchObject({
    raise: "7",
    prices: "6",
  });
});
