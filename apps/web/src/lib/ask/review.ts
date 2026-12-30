import { type Run, type Code, shift } from "@/components/research/math";
import { step } from "./evidence";
export const methods: Record<string, string> = {
  naive: "Repeats the last observation.",
  snaive: "Repeats the corresponding observation from an earlier season.",
  drift: "Extends the average change between the first and last training points.",
  ets: "Smooths recent observations. Trend and seasonality depend on the fitted specification.",
  arima: "Models dependence in the series or its differences, allowing for past shocks where configured.",
  sarima: "Adds seasonal terms or seasonal differencing to the ARIMA family.",
  rf: "Averages predictions from trees fitted to past changes and summary features.",
  xgboost: "Builds trees in sequence to correct earlier errors using historical features.",
};
export function issued(runs: Run[], code: Code) {
  return runs
    .filter((r) => r.kind === "forecast" && r.state === "completed" && Object.hasOwn(methods, r.model))
    .flatMap((r) =>
      r.rows
        .filter(
          (p) =>
            p.origin === r.cutoff &&
            Number.isInteger(p.step) &&
            p.step > 0 &&
            p.step <= r.horizon &&
            shift(p.origin, p.step * step(code)) === p.target &&
            Number.isFinite(p.prediction),
        )
        .map((p) => ({ r, p })),
    );
}
type Entry = ReturnType<typeof issued>[number];
export function peers(all: Entry[], a: Entry) {
  return all.filter(
    ({ r, p }) =>
      r.model !== a.r.model &&
      r.snapshot === a.r.snapshot &&
      p.step === a.p.step &&
      p.target === a.p.target &&
      p.origin === a.p.origin,
  );
}
