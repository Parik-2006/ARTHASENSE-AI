import { shift, type Code } from "@/components/research/math";
const counts: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10, twelve: 12 };
export function relative(q: string, c: Code, end: string) {
  const match = q.match(
    /\b(last|past|previous|current)?\s*(one|two|three|four|five|six|ten|twelve|\d{1,2})?[- ]*(financial years?|fiscal years?|years?|months?)\b(?:\s+(ago))?/,
  );
  if (!match) return;
  const [, prefix, num, unit, ago] = match;
  const n = num ? (counts[num] ?? Number(num)) : 1;
  if (!(n > 0 && n <= 30)) return;
  if (/financial|fiscal/.test(unit) && prefix) {
    const now = new Date(Date.now() + 19800000);
    const start = now.getUTCFullYear() - Number(now.getUTCMonth() < 3) + "-04-01";
    return prefix === "current"
      ? { from: start, end }
      : { from: shift(start, -12 * n), end: shift(start, c === "gdp" ? -3 : -1) };
  }
  if (ago && num) return { end: shift(end, -n * (unit.startsWith("year") ? 12 : 1)) };
  if (num && prefix && unit.startsWith("month") && c !== "gdp") return { from: shift(end, 1 - n), end };
  if (prefix && unit.startsWith("year") && !num && prefix !== "current" && /compare|versus|vs/.test(q))
    return { from: shift(end, -12), end };
}
