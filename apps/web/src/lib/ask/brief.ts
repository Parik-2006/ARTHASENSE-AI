import { evidence, type Collection } from "./evidence";
import { verified } from "./claims";
import { indiaDay } from "@/components/layout/daily";
export function age(period: string, now: number) {
  const then = Date.parse(period + "T00:00:00+05:30");
  if (!Number.isFinite(then) || !Number.isFinite(now) || now < then) return "Age unknown";
  const days = indiaDay(now) - indiaDay(then);
  return days + (days === 1 ? " day" : " days") + " since period start";
}
export function latest(c: Collection) {
  return evidence(c, "annual")
    .filter(verified)
    .sort((a, b) => a.period.localeCompare(b.period))
    .at(-1);
}
