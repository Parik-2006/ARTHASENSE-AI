import type { Answer } from "./answer";
import type { Collection } from "./evidence";
import type { Plan } from "./query";
import { planAnswers } from "./planner";
import { normalize } from "./lexicon";
export type Turn = Answer & { parts?: Answer[]; label?: string };
export function remember(turns: Turn[], answer: Turn) {
  return [answer, ...turns.filter((t) => t.plan.intent !== "private")].slice(0, 8);
}
export function converse(query: string, data: Collection[], turns: Turn[], selection?: Plan): Turn {
  const q = normalize(query);
  const previous = turns.find((t) => t.plan.code);
  const ctx: Plan = selection ?? previous?.plan ?? { intent: "clarify" };
  if (/^(compare both|show both|same comparison|compare the first and second)[?.!]*$/.test(q)) {
    const pair = turns.find((t) => t.plan.intent === "compare");
    if (pair) return pair;
    const [a, b] = turns.filter((t) => t.plan.code);
    if (a && b && a.plan.code !== b.plan.code)
      return converse("compare " + a.plan.code + " and " + b.plan.code, data, []);
  }
  if (/all three|all (?:of )?them|three readings/.test(q) && ctx.code) {
    const recent = turns.filter((t) => t.plan.code === ctx.code && t.plan.metric === ctx.metric).slice(0, 3);
    const pts = recent.flatMap((t) => t.points.slice(-1)).sort((a, b) => a.period.localeCompare(b.period));
    if (
      pts.length === 3 &&
      new Set(pts.map((p) => p.period)).size === 3 &&
      pts.every((p) => p.source.baseYear === pts[0].source.baseYear)
    )
      return {
        plan: { ...ctx, intent: "history" },
        points: pts,
        summary: pts
          .map(
            (p) =>
              p.period.slice(0, 7) +
              " · " +
              p.value.toLocaleString("en-IN", { maximumFractionDigits: 4 }) +
              " " +
              p.unit,
          )
          .join(" / "),
        note: "Three selected observations. No interpolation across gaps.",
      };
    return {
      plan: { intent: "clarify" },
      summary: "Choose three available dates for the same measure first.",
      points: [],
    };
  }
  const tasks = planAnswers(query, data, ctx);
  const primary = tasks.find((a) => a.points.length) ?? tasks.find((a) => a.plan.intent === "forecast") ?? tasks[0];
  if (primary.plan.intent === "forecast" && !primary.plan.model && primary.plan.code === ctx.code)
    primary.plan.model = ctx.model;
  const label =
    primary.plan.intent === "private"
      ? "Private calculation"
      : [
          primary.plan.code?.toUpperCase(),
          primary.plan.other?.toUpperCase(),
          primary.plan.intent,
          primary.plan.period?.slice(0, 7),
        ]
          .filter(Boolean)
          .join(" · ");
  return { ...primary, label, parts: tasks.filter((a) => a !== primary) };
}
