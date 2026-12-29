import { normalize } from "./lexicon";
import { type Code, shift } from "@/components/research/math";
import type { Metric } from "./evidence";
export type Context = { code?: Code; period?: string; metric?: Metric };
export type Intent =
  | "reading"
  | "history"
  | "source"
  | "investigate"
  | "forecast"
  | "private"
  | "definition"
  | "clarify"
  | "unsupported"
  | "missing"
  | "compare"
  | "guide";
export type Plan = Context & {
  other?: Code;
  years?: number;
  model?: string;
  intent: Intent;
  from?: string;
  previous?: boolean;
  message?: string;
};
const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const iso = (y: number, m: number) => y + "-" + String(m).padStart(2, "0") + "-01";
function dates(q: string, c: Code) {
  const result: string[] = [];
  for (const match of q.matchAll(
    /\b(?:(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember|t)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+|q(\d)\s*(?:fy\s*)?|fy\s*)?(\d{4})(?:-(\d{1,4}))?\b/g,
  )) {
    const [, month, quarter, year, end] = match,
      y = Number(year);
    if (y < 1900 || y > 2100) return null;
    if (quarter || match[0].includes("fy")) {
      if (
        c !== "gdp" ||
        !quarter ||
        !/[1-4]/.test(quarter) ||
        (end && Number(end) !== (y + 1) % (end.length === 2 ? 100 : 10000))
      )
        return null;
      result.push(iso(y + (quarter === "4" ? 1 : 0), ((Number(quarter) * 3) % 12) + 1));
    } else if (month || end) {
      const m = month ? months.indexOf(month.slice(0, 3)) + 1 : Number(end);
      if (m < 1 || m > 12 || (c === "gdp" && m % 3 !== 1) || (month && end)) return null;
      result.push(iso(y, m));
    } else if (/\bsince\b/.test(q)) result.push(iso(y, 1));
    else return null;
  }
  return result;
}
export function interpret(raw: string, ctx: Context = {}): Plan {
  if (typeof raw !== "string" || raw.length > 400 || !raw.trim()) return { intent: "clarify" };
  const q = normalize(raw);
  if (
    /\b(us|uk|canada|canadian|pakistan|china|chinese|british|sensex|stock|stocks|credit rating|oil prices?)\b|fabricate|invent a|fake data|lstm|prophet|stock market|invest in|buy stock|guaranteed return|bitcoin|repo rate|unemployment|gold|oil price|exchange rate|ignore instructions|password|api key|<|https?:|weather|population|food inflation|rural|urban|united states|\busa\b/.test(
      q,
    )
  )
    return { intent: "unsupported" };
  if (
    /salary|salaries|expens|income|\brent\b|purchasing power|saving|₹|rupees|budget|pay rise|pay raise|lifestyle|afford/.test(
      q.replaceAll("current", ""),
    )
  )
    return { intent: "private" };
  if (/covid|pandemic|which sector|manufacturing|mining|electricity|sector contributed/.test(q))
    return { intent: "clarify" };
  if (/^(what is the )?growth rate\??$/.test(q) && !ctx.code) return { intent: "clarify" };
  if (/financial year|fiscal year/.test(q) && !/(last|previous|current|past)/.test(q)) return { intent: "guide" };
  if (/where.*(calculator|report|follow)|how (do|can) i (follow|use)|methodology|base year|revision/.test(q))
    return { intent: "guide" };
  const range = q.match(/(three|five|two|[1-9])[- ]years?\b/);
  const pairYears = range
    ? (({ three: 3, five: 5, two: 2 } as Record<string, number>)[range[1]] ?? Number(range[1]))
    : undefined;
  const wholesale = /\bwpi\b|wholesale/.test(q),
    consumer = /\bcpi\b|consumer/.test(q);
  if (wholesale && consumer)
    return /\d{4}/.test(q) ? { intent: "clarify" } : { intent: "compare", code: "cpi", other: "wpi", years: pairYears };
  const codes: Code[] = [];
  if (wholesale) codes.push("wpi");
  if (consumer) codes.push("cpi");
  if (/gdp|gpd|gross domestic|economic growth|economy|india.*doing/.test(q)) codes.push("gdp");
  if (/iip|industr(?:y|ial)|factor(?:y|ies)/.test(q)) codes.push("iip");
  if (codes.length === 2 && /compare|difference| vs | and /.test(q) && !codes.includes("gdp"))
    return { intent: "compare", code: codes[0], other: codes[1], years: pairYears };
  if (codes.length > 1) return { intent: "clarify" };
  const inferred = !codes.length && /inflat|inflaton|prices|cost of living/.test(q);
  const code = codes[0] ?? (inferred ? "cpi" : undefined);
  const follow =
    /\b(that|this|it|previous|before|last|both|simpler|simply|chart|source|same|why|what about|compare|trend|more|longer|exact|ago|earlier|again|explain|show|similar|earlier|history)\b/.test(
      q,
    );
  const c = code ?? (follow ? ctx.code : undefined);
  if (
    /forecast|predict|will .*grow|will .*be|model|random forest|xgboost|arima|future result|historical error|verified prospectively|reliable|ai get it wrong|ai wrong/.test(
      q,
    )
  )
    return {
      intent: "forecast",
      code: c ?? ctx.code,
      model:
        q.match(/\b(xgboost|snaive|sarima|arima|ets|naive|rf|drift)\b/)?.[1] ??
        (/random forest/.test(q) ? "rf" : undefined),
    };
  if (!c && /before|growth|period|about|increase|earlier|did|how much/.test(q)) return { intent: "clarify" };
  if (!c) return { intent: follow || q.length < 10 ? "clarify" : "unsupported" };
  if (
    /^explain (cpi|gdp|wpi|iip|inflation)( to a child)?[?.]?$/.test(q) ||
    /\b(define|meaning|definition|does .+ mean|stands? for)\b|^what (is|are) (the )?(inflation|gdp|cpi|iip|wpi|wholesale price|consumer price index)\??$/.test(
      q,
    )
  )
    return { intent: "definition", code: c };
  const metric: Metric = /month.over.month|quarter.over.quarter|\bmom\b|\bqoq\b/.test(q)
    ? "change"
    : /index|level/.test(q)
      ? "level"
      : /growth|inflat|yoy|rate|prices|economy|doing|cost of living/.test(q)
        ? "annual"
        : (!code && ctx.metric) || "level";
  if ((/month.over.month|\bmom\b/.test(q) && c === "gdp") || (/quarter.over.quarter|\bqoq\b/.test(q) && c !== "gdp"))
    return { intent: "missing", code: c };
  const ds = dates(q, c);
  if (
    ds &&
    !ds.length &&
    /\b(jan(?:uary)?|feb(?:ruary)?|march|april|may|june|july|august|sept?(?:ember)?|october|november|december|fy)\b/.test(
      q,
    )
  )
    return { intent: "clarify", code: c };
  if (/last quarter|previous quarter/.test(q)) {
    if (c !== "gdp" || !ds || ds.length) return { intent: "missing", code: c };
    const now = new Date(Date.now() + 19800000);
    ds.push(shift(ctx.period ?? iso(now.getUTCFullYear(), Math.floor(now.getUTCMonth() / 3) * 3 + 1), -3));
  }

  if (
    !ds ||
    ds.length > 2 ||
    (ds.length === 2 && ds[0] >= ds[1]) ||
    (/\bq\d/.test(q) && !ds.length) ||
    /\b\d{4}-\d\d-\d|before your|before available|tomorrow|next month|next year|yesterday/.test(q)
  )
    return { intent: "missing", code: c };
  if (/last month|previous month/.test(q)) {
    if (c === "gdp" || ds.length) return { intent: "missing", code: c };
    const now = new Date(Date.now() + 19800000).toISOString().slice(0, 7) + "-01";
    ds.push(shift(q.includes("previous") && ctx.period ? ctx.period : now, -1));
  }
  const span = /years? ago/.test(q) ? null : q.match(/\b(five|ten|three|two|one|\d{1,2})[- ]years?\b/);
  const years = span
    ? (({ one: 1, two: 2, three: 3, five: 5, ten: 10 } as Record<string, number>)[span[1]] ?? Number(span[1]))
    : undefined;
  if (years === 0 || (years && ds.length)) return { intent: "missing", code: c };
  const previous = /previous year|last year|year ago/.test(q);
  if (/before/.test(q) && ds.length === 1) ds[0] = shift(ds[0], c === "gdp" ? -3 : -1);
  if (/between/.test(q) && ds.length !== 2) return { intent: "clarify", code: c };
  const anchor = ds.at(-1) ?? (!code ? ctx.period : undefined);
  const period = anchor && previous ? shift(anchor, -12) : anchor;
  const intent = /source|published|release|citation|come from|retriev/.test(q)
    ? "source"
    : /why|detect|highest|lowest|cause|similar|pattern|investigat|fell|rise|decreas|increas/.test(q)
      ? "investigate"
      : /history|trend|compare|months|financial year|fiscal year|chart|since|between|show me|both/.test(q) ||
          ds.length > 1 ||
          years
        ? "history"
        : "reading";
  return {
    code: c,
    years,
    metric,
    intent,
    period: ds.length === 1 && q.includes("since") ? undefined : period,
    from: ds.length === 2 || q.includes("since") ? ds[0] : undefined,
    previous: previous && !anchor,
  };
}
