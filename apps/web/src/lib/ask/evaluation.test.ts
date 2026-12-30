import { expect, it } from "vitest";
import { interpret } from "./query";
import { codes } from "@/components/research/math";
const prompts = [
  ["reading", "Latest @"],
  ["reading", "What is the current @ level?"],
  ["source", "Source of @"],
  ["history", "Chart @"],
  ["investigate", "Why did @ change?"],
  ["source", "When was @ published?"],
  ["history", "Show @ history"],
  ["reading", "Annual growth of @"],
  ["source", "Which release contains @?"],
  ["investigate", "Find similar @ patterns"],
  ["history", "Compare @"],
  ["reading", "What was @?"],
  ["history", "Trend in @"],
  ["source", "Where did @ come from?"],
  ["investigate", "What caused @ to move?"],
  ["reading", "India @ level"],
  ["investigate", "Investigate @"],
  ["reading", "Report @ rate"],
];
export const cases = codes.flatMap((code) =>
  prompts.flatMap(([intent, template], i) =>
    [2024, 2025, 2026].map((y) => {
      const m = i % 12;
      const when =
        code === "gdp"
          ? "Q" + ((i % 4) + 1) + " FY" + y
          : "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[m] + " " + y;
      const period =
        code === "gdp"
          ? y + Number(i % 4 === 3) + "-" + ["04", "07", "10", "01"][i % 4] + "-01"
          : y + "-" + String(m + 1).padStart(2, "0") + "-01";
      return {
        query: template.replace("@", code.toUpperCase()) + " · " + when,
        code,
        intent,
        period,
        split: i >= 14 ? "held" : "development",
      };
    }),
  ),
);
it.each(cases)("$split $query", ({ query, intent, code, period }) =>
  expect(interpret(query)).toMatchObject({ intent, code, period }),
);
