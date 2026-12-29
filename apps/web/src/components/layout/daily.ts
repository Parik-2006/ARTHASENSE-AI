import type { RoundSpec } from "../forecasting/studio/rules";
const dayMs = 86400000;
export const indiaDay = (time: number) => Math.floor((time + 19800000) / dayMs);
export const untilTomorrow = (time: number) =>
  (indiaDay(time) + 1) * dayMs - 19800000 - time;
export function dailySpec(day: number): RoundSpec {
  return {
    code: (["cpi", "wpi", "iip"] as const)[day % 3],
    model: ["xgboost", "rf", "sarima", "drift"][Math.floor(day / 3) % 4],
    h: 1,
  };
}
export function dailyIndex(day: number, length: number) {
  return length ? Math.floor(day / 3) % length : -1;
}
