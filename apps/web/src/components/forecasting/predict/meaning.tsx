import { names } from "../studio/rules";
import {
  type Model,
  type Estimate,
  period,
  labels,
  level,
  number,
  cost,
} from "./records";
import { Glyph } from "./art";
export const help: Record<Model, [string, string]> = {
  sarima: [
    "Studies recent changes and patterns that repeat each year.",
    "A seasonal pattern can weaken or shift.",
  ],
  arima: [
    "Uses recent changes and past forecast errors to estimate the next movement.",
    "An abrupt change can make earlier relationships less useful.",
  ],
  ets: [
    "Smooths the series, giving recent readings more weight.",
    "It can respond slowly to a turning point.",
  ],
  drift: [
    "Extends the average change between the first and last readings.",
    "The endpoints can have an outsized influence.",
  ],
  rf: [
    "Combines estimates from many decision trees trained on past patterns.",
    "It can struggle with values outside its training experience.",
  ],
  xgboost: [
    "Builds a sequence of trees that correct earlier prediction errors.",
    "Corrections learned from the past may not carry forward.",
  ],
  snaive: [
    "Reuses the value for the matching season of an earlier year.",
    "An unusual year can carry through to the estimate.",
  ],
  naive: [
    "Assumes the last recorded value stays unchanged.",
    "It ignores trends and seasonal changes.",
  ],
};
export function Explanation({ p }: { p: Estimate }) {
  const [how, limit] = help[p.model];
  return (
    <div className="fpExplain" key={p.key}>
      <Glyph name={p.model} />
      <div>
        <h3>{names[p.model]}</h3>
        <p>
          {how} {limit}
        </p>
        <small>
          How this method works. The saved result does not identify real-world
          causes.
        </small>
      </div>
    </div>
  );
}
export function Base({ p }: { p: Estimate }) {
  return (
    <div className="fpBase">
      Based on data through {period(p.code, p.origin)} ·{" "}
      {level(p.code, p.start)} · {p.unit}
      <details>
        <summary>Forecast source and uncertainty</summary>
        <p>
          Forecast · {names[p.model]} · Run {p.id} · Issued{" "}
          {p.issued || "date unavailable"}
        </p>
        <p>
          {labels[p.code]} · Base {p.base} · {period(p.code, p.origin)} (
          {level(p.code, p.start)}) → {period(p.code, p.target)} (
          {level(p.code, p.value)}) · {p.months} months
        </p>
        <Band p={p} />
        <p>
          {p.method || "Interval method unavailable"} ·{" "}
          {p.test
            ? "Backtest " +
              p.test.id +
              " · " +
              p.test.count +
              " cases · mean absolute error " +
              number(p.test.mae)
            : "No matching backtest supplied"}
        </p>
        <a href={"/indicators/" + p.code}>Source series</a> ·{" "}
        <a href="/methodology">Methodology</a>
      </details>
      {p.latest > p.origin && (
        <p>
          <b>A newer official reading is available.</b>{" "}
          {period(p.code, p.latest)} · {level(p.code, p.latestValue)}. This
          older forecast uses its original starting value.
        </p>
      )}
      {p.revised !== null && (
        <small>
          The starting reading was later revised to {level(p.code, p.revised)}.
        </small>
      )}
    </div>
  );
}
export function changeText(p: Estimate) {
  return (
    labels[p.code] +
    " could " +
    (p.change === 0
      ? "stay unchanged"
      : (p.change > 0 ? "rise" : "fall") +
        " by " +
        number(Math.abs(p.change)) +
        "%")
  );
}
export const money = (v: number) => "₹" + number(v);
export function impact(p: Estimate) {
  if (p.code === "cpi" || p.code === "wpi") {
    const v = p.code === "cpi" ? 10000 : 100000;
    return (
      (p.code === "cpi" ? "A ₹10,000 basket" : "A ₹1,00,000 purchase") +
      " could cost " +
      money(cost(v, p)) +
      " at average prices."
    );
  }
  return p.model === "naive"
    ? "This method assumes output stays unchanged."
    : changeText(p) + ".";
}
export function Band({ p }: { p: Estimate }) {
  const bounds = p.bounds ?? p.wide;
  return bounds ? (
    <p>
      Estimated {p.bounds ? 80 : 95}% range · {level(p.code, bounds[0])} to{" "}
      {level(p.code, bounds[1])}. Actual values can fall outside it.
    </p>
  ) : (
    <p>No estimated range was saved for this step.</p>
  );
}
