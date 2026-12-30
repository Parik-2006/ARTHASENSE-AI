import { engine, type Answer } from "./answer";
import { splitTasks, normalize } from "./lexicon";
import { interpret, type Context } from "./query";
import type { Collection } from "./evidence";
export function planAnswers(raw: string, data: Collection[], ctx: Context = {}) {
  const whole = interpret(raw, ctx);
  if (
    raw.length > 400 ||
    whole.intent === "private" ||
    whole.intent === "compare" ||
    /https?:|<|password|api key/i.test(raw)
  )
    return [engine.answer({ query: raw, ctx, data })];
  const answers: Answer[] = [];
  for (const task of splitTasks(raw)) {
    const q = normalize(task);
    const a = engine.answer({ query: task, data, ctx });
    if (a.plan.code) ctx = a.plan;
    if (!answers.some((x) => x.summary === a.summary) && q) answers.push(a);
  }
  return answers.length ? answers : [engine.answer({ query: raw, ctx, data })];
}
