import { pay, basket, parse, rate } from "@/components/intelligence/life/math";
export const example = {
  income: "50000",
  expenses: "30000",
  rent: "0",
  rentRate: "6",
  raise: "5",
  prices: "6",
  extra: "0",
};
export type Path = typeof example;
export function assumptions(query: string) {
  const q = query
    .toLowerCase()
    .replace(/(\d)\s*(?:percent|प्रतिशत|ಶೇಕಡಾ)/g, "$1%")
    .replace(/(?<=\d),(?=\d)/g, "");
  const income = q.match(/(?:salary|income|earn)\s*(?:is|of|=|:)?\s*₹?\s*(-?\d+(?:\.\d+)?)(?![\d%])/);
  const amount = q.match(/₹\s*(\d+(?:\.\d+)?)/);
  const fixed = !income && amount && /worth|power|ಮೌಲ್ಯ|क्रय|value/.test(q);
  const updates = {
    income: income?.[1] ?? (fixed ? amount?.[1] : undefined),
    expenses: fixed ? "0" : q.match(/expenses?\s*(?:are|is|of|=|:)?\s*₹?\s*(-?\d+(?:\.\d+)?)/)?.[1],
    raise: fixed
      ? "0"
      : (q.match(/(-?\d+(?:\.\d+)?)%\s*(?:increment|raise|hike)/)?.[1] ??
        q.match(/(?:salary grows|salary increased|raise|hike|increment)\s*(?:by|of)?\s*(-?\d+(?:\.\d+)?)%/)?.[1]),
    prices: q.match(/inflation\s*(?:is|of|at|stays at)?\s*(-?\d+(?:\.\d+)?)%/)?.[1],
  };
  const values = { ...example };
  for (const key of Object.keys(updates) as (keyof typeof updates)[])
    if (updates[key] !== undefined) values[key] = updates[key];
  const duration = q.match(/\b(\d+)\s*years?/)?.[1];
  return {
    values,
    year: duration && Number(duration) <= 20 ? Number(duration) : /five years|ಐದು|पाँच/.test(q) ? 5 : 1,
    parsed: Object.keys(updates).filter((k) => updates[k as keyof typeof updates] !== undefined),
  };
}
export function timeline(path: Path) {
  const income = parse(path.income),
    cost = parse(path.expenses),
    rent = parse(path.rent),
    rise = rate(path.raise),
    prices = rate(path.prices),
    housing = rate(path.rentRate),
    extra = parse(path.extra);
  if (![income, cost, rent, rise, prices, housing, extra].every(Number.isFinite) || rent > cost) return null;
  return Array.from({ length: 21 }, (_, year) => {
    const { nominal, real, required } = pay(income, rise, prices, year);
    const expenses = basket(
      [
        { amount: rent, r: housing },
        { amount: cost - rent + extra, r: prices },
      ],
      year,
    ).total;
    const surplus = nominal - expenses;
    return { year, nominal, real, required, expenses, surplus, change: surplus - (income - cost) };
  });
}
