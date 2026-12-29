import { period, show } from "@/components/intelligence/life/math";
import { shift } from "@/components/research/math";
import { type Plan, interpret, type Context } from "./query";
import { type Evidence, type Collection, registry, topics } from "./evidence";
import { normalize } from "./lexicon";
import { relative } from "./window";
import { retrieve } from "./knowledge";
import { verified, movement } from "./claims";
import { localProvider } from "./provider";
export type Answer = { plan: Plan; summary: string; points: Evidence[]; note?: string };
const missing =
  "No compatible reading. Try a month and year or a fiscal quarter like Q2 FY2025-26. Coverage is limited to the current base.";
const copy = {
  clarify: "Which measure and period do you mean? Try CPI inflation or real GDP growth.",
  unsupported: "I can help with Indian CPI, WPI, IIP and real GDP. I can’t verify that request.",
  missing,
  compare:
    "CPI tracks household purchases. WPI measures wholesale goods. Different baskets and weights mean their rates can diverge.",
  guide:
    "A base year sets the reference for an index. A revision updates a past reading. India’s fiscal year starts in April. Visit Methodology for formulas, or Report Card to inspect predictions.",
  private: "Try a private scenario. Check the amounts and assumptions before using the result.",
  forecast:
    "Forecasts are uncertain. Historical tests replay the past. Only eligible outcomes after issue can measure prospective accuracy. GDP evidence is indicative.",
};
export function describe(p: Evidence) {
  return (
    p.code.toUpperCase() +
    " · " +
    period(p.code, p.period) +
    " · " +
    (p.metric === "annual" ? "year-on-year" : p.metric === "change" ? "change from previous period" : "level") +
    " · " +
    show(p.value, 4) +
    " " +
    p.unit
  );
}
function resolve({ query, ctx, data }: { query: string; ctx: Context; data: Collection[] }): Answer {
  const plan = interpret(query, ctx),
    { code, metric, intent } = plan;
  const simple = (summary: string): Answer => ({ plan, summary, points: [] });
  if (intent === "definition" && code) return simple(topics[code]);
  if (
    intent === "guide" ||
    (intent === "unsupported" && /compound|disinflation|deflation|evidence passport/i.test(query))
  ) {
    const lesson = retrieve(normalize(query), code);
    if (lesson) return { ...simple(lesson.title + " · " + lesson.text), note: lesson.limit };
  }
  if (intent === "compare" && plan.other === "iip")
    return simple(
      "Industrial production measures output, while price indices measure prices. Compare annual changes with care.",
    );
  if (intent in copy) return simple(copy[intent as keyof typeof copy]);
  if (!code || !metric || !(intent in registry)) return simple(copy.clarify);
  const sets = data.filter((s) => s.code === code);
  if (sets.length !== 1) return simple("Evidence unavailable or ambiguous. Refresh to retry.");
  let all = registry[intent as keyof typeof registry](sets[0], metric);
  let end = plan.previous && all.length ? shift(all.at(-1)!.period, -12) : (plan.period ?? all.at(-1)?.period);
  if (plan.years && end) plan.from = shift(end, -12 * plan.years);
  const range =
    end &&
    relative(
      normalize(query),
      code,
      plan.previous || /compare.*(last|previous) year/i.test(query) ? (ctx.period ?? all.at(-1)!.period) : end,
    );
  if (range) {
    end = range.end;
    plan.from = range.from;
  }
  const back = sets[0].back;
  if (
    code === "cpi" &&
    back &&
    back.code === code &&
    back.source.baseYear === sets[0].source.baseYear &&
    end &&
    (plan.from ?? end) < (all[0]?.period ?? end)
  ) {
    const historic = registry[intent as keyof typeof registry](back, metric);
    if (historic.length && all.length && historic.at(-1)!.period >= all[0].period) return simple(missing);
    all = [...historic, ...all];
  }
  const points = all.filter((p) => end && p.period <= end && (!plan.from || p.period >= plan.from));
  const last = points.at(-1);
  if (!last || last.period !== end || (plan.from && points[0].period !== plan.from)) return simple(missing);
  if (!points.every(verified)) return simple(missing);
  const move = intent === "investigate" ? movement(points) : undefined;
  const direction = move
    ? " Compared with " +
      period(code, move.prior.period) +
      ", " +
      move.direction +
      " by " +
      show(Math.abs(move.diff), 4) +
      " " +
      move.unit +
      "."
    : "";
  const start = points[0];
  const delta = last.value - start.value;
  const comparison =
    intent === "history" && points.length > 1
      ? ". From " +
        period(code, start.period) +
        ", " +
        show(delta, 4) +
        " " +
        (metric === "level" ? last.unit : "percentage points") +
        " (end minus start)."
      : "";
  return {
    plan: { ...plan, period: end },
    summary: describe(last) + comparison + direction,
    points,
    note:
      (points.some((x) => x.id.includes(".back."))
        ? "Includes the official 2024-base back series. Missing periods are gaps. "
        : "") +
      topics[code] +
      " " +
      (intent === "investigate" ? "Aggregate data alone cannot establish the cause. " : "") +
      (last.derived ? "Calculated from same-base levels. " : "") +
      "Dates refer to observations, not today’s conditions.",
  };
}
export const engine = localProvider(resolve, { plan: { intent: "missing" }, summary: missing, points: [] } as Answer);
