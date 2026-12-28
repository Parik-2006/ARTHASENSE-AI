"use client";
import { displayName } from "@/lib/presentation";
import { inLakhCrore } from "@/lib/forecast-meta";
import Link from "next/link";
import { useState } from "react";
import {
  type Data,
  type Obs,
  fmt,
  ratio,
  number,
  shift,
  unit,
  qualify,
} from "./math";
import { Box, Select, Table, useChoice } from "./ui";

const notes = {
  gdp: "Real GDP measures domestic output at constant 2022–23 prices. Nominal GDP uses current prices and is outside this series. GDP equals gross value added plus product taxes less product subsidies. Q1 begins in April and Q4 spans January–March. Annual totals require four fiscal quarters. Figures can be revised. Raw units are ₹ crore. Charts can show lakh crore.",
  cpi: "The all-India combined general Consumer Price Index measures household basket prices against 2024 = 100. Index points differ from inflation, the percentage change over time. Published inflation can differ from changes computed from rounded levels. The official back series precedes January 2025.",
  wpi: "Wholesale prices cover goods at the wholesale stage. All commodities includes primary articles, fuel and power, and manufactured products. Changes in this basket need not pass through to consumers. Pre-April 2023 levels are the 2011–12 series divided by 1.53. The link changes scale without recreating current weights.",
  iip: "Industrial production measures output volume across mining, manufacturing and electricity. A rising index indicates expansion relative to the comparison period. Only the general index uses historical division by 1.3834 before April 2023. Composition changes limit comparison.",
};
const library: Record<string, [string, string, string, string]> = {
  naive: [
    "Naive",
    "Repeat the latest level.",
    "ŷ(T+h) = y(T). No fit. A useful persistence baseline that misses trends.",
    "1 / 1",
  ],
  snaive: [
    "Seasonal naive",
    "Repeat the same season.",
    "Reuse the latest matching month or fiscal quarter, cycling every 12 or 4 steps. Captures seasonality but assumes it repeats.",
    "12 / 4",
  ],
  drift: [
    "Drift",
    "Extend the average change.",
    "ŷ(T+h) = y(T) + h × (y(T) − y(1))/(T−1). Uses endpoints, so shocks at either end matter.",
    "4 / 4",
  ],
  ets: [
    "Exponential smoothing",
    "Weight recent changes more heavily.",
    "State-space level, trend and seasonal candidates use training AICc. A simple level update is L(t) = αy(t) + (1−α)L(t−1). Smooth patterns help, structural breaks hurt.",
    "12 / 12",
  ],
  arima: [
    "ARIMA",
    "Use recent changes and past surprises.",
    "Difference levels, then fit autoregressive and moving-average terms by training AICc. Forecast recursively with future shocks set to their expectation. Requires stable differenced dynamics.",
    "11 / 11",
  ],
  sarima: [
    "Seasonal ARIMA",
    "Add year-apart dependence.",
    "Seasonal lag operators supplement ARIMA. Choose orders inside each window by AICc. Repeated seasonal cycles help. Short histories weaken estimation.",
    "36 / 16",
  ],
  rf: [
    "Random forest",
    "Average independent decision trees.",
    "Seeded trees split lagged changes, recent means, dispersion and calendar features. Direct models predict cumulative change at each step. Nonlinear but poor at extrapolating unseen changes.",
    "37 / 29",
  ],
  xgboost: [
    "XGBoost",
    "Add small trees that correct earlier errors.",
    "Gradient boosting adds a learning-rate-scaled tree to the preceding estimate. Direct step models use lagged changes and calendar features. Flexible but vulnerable to overfitting small samples.",
    "37 / 29",
  ],
};
const help: Record<string, string> = {
  mae: "MAE = mean |e|. Lower is better. Same units as the series. Large misses can be obscured.",
  rmse: "RMSE = √mean(e²). Lower is better. Same units as the series. Outliers dominate.",
  bias: "Bias = mean(e). Near zero is desirable. Opposing misses can cancel. Positive means overprediction.",
  smape:
    "sMAPE = mean 200|e|/(|A|+|F|) %. Lower is better. Two zero values contribute zero. Sensitive near zero.",
  mape: "MAPE = mean 100|e/A| %. Lower is better. Undefined at zero and unstable near zero. Educational only.",
  mase: "MASE = mean |e|/s. Lower is better. s is the mean absolute one-step training change at each origin. Skip zero scales. Unitless.",
  direction:
    "Directional accuracy = share of matching signs for forecast and actual changes from the origin. Higher is better. Magnitude is ignored. Educational only.",
  coverage_80:
    "80% coverage = share with lower ≤ A ≤ upper. Compare with 0.80. Small samples are noisy.",
  coverage_95:
    "95% coverage uses the same rule at 0.95. Wider intervals can increase coverage without improving precision.",
  width_80:
    "80% width = mean upper − lower. Narrower is useful only with adequate coverage. Same units as the series.",
  width_95:
    "95% width uses the same difference. Compare only like units and nominal coverage.",
  gain: "Gain = 100(1 − model MAE / baseline MAE) %. Higher is better. Requires identical origins and nonzero baseline error.",
};
function Calculator({
  h,
  index,
  quarterly,
}: {
  h: Obs[];
  index: number;
  quarterly: boolean;
}) {
  const x = h[index],
    prev = h.find((o) => o.period === shift(x.period, quarterly ? -3 : -1)),
    prior = h.find((o) => o.period === shift(x.period, -12));
  const [current, set] = useState(String(x.original)),
    [previous, compare] = useState(String(prev?.original ?? ""));
  const [forecast, predict] = useState(String(prev?.original ?? "")),
    [windowSize, window] = useState(3);
  const a = number(current),
    b = number(previous),
    f = number(forecast),
    e = f - a;
  const tail = h
    .slice(Math.max(0, index - windowSize + 1), index + 1)
    .map((o) => o.value);
  const mean = tail.reduce((s, v) => s + v, 0) / tail.length;
  const mid = (tail.length - 1) / 2;
  const slope =
    tail.reduce((s, v, i) => s + (i - mid) * (v - mean), 0) /
    tail.reduce((s, _, i) => s + (i - mid) ** 2, 0);
  const scale =
    h
      .slice(1, index)
      .reduce((s, r, i) => s + Math.abs(r.value - h[i].value), 0) /
    (index - 1);
  const lastYearPrev =
    prev && h.find((o) => o.period === shift(prev.period, -12));
  const yoy = prior ? ratio(a, prior.value) : null,
    old = lastYearPrev ? ratio(b, lastYearPrev.value) : null;
  const width = Number.isFinite(scale) ? scale : 0;
  return (
    <>
      <div className="controls">
        {(
          [
            ["Current level", current, set],
            ["Previous level", previous, compare],
            ["Example forecast", forecast, predict],
          ] as const
        ).map(([l, v, fn]) => (
          <label key={l}>
            {l}
            <input
              type="number"
              step="any"
              value={v}
              onChange={(e) => fn(e.target.value)}
            />
          </label>
        ))}
        <button
          onClick={() => {
            set(String(x.original));
            compare(String(prev?.original ?? ""));
            predict(String(prev?.original ?? ""));
            window(3);
          }}
        >
          Reset example
        </button>
      </div>
      <p>
        Editable examples start at published levels and a naive forecast. They
        never update stored data. A dash means missing comparisons or an
        undefined calculation.
      </p>
      {a > 0 && b > 0 && f >= 0 ? (
        <>
          <Table
            heads={["Calculation", "Substitution", "Result"]}
            rows={[
              ["Absolute change", a + " − " + b, fmt(a - b)],
              [
                "Period change (%)",
                fmt(a - b) + " / " + b + " × 100",
                fmt(ratio(a, b)),
              ],
              [
                "Year-on-year (%)",
                prior
                  ? "(" + a + " / " + prior.value + " − 1) × 100"
                  : "Prior year unavailable",
                fmt(yoy),
              ],
              [
                "Rate change (pp)",
                fmt(yoy) + " − " + fmt(old),
                fmt(yoy != null && old != null ? yoy - old : null),
              ],
              ...(quarterly
                ? [["₹ lakh crore", a + " / 100000", fmt(inLakhCrore(a))]]
                : []),
              ["Signed error", f + " − " + a, fmt(e)],
            ]}
          />
          <p>
            Single-pair illustration · A = {a}, F = {f}, e = F − A. The example
            range uses one mean absolute historical change on each side of your
            previous input to demonstrate containment. It has no calibrated
            probability.
          </p>
          <Table
            heads={["Metric", "Illustrative value"]}
            rows={[
              ["MAE", fmt(Math.abs(e))],
              ["RMSE", fmt(Math.sqrt(e * e))],
              ["Bias", fmt(e)],
              ["MAPE %", fmt(100 * Math.abs(e / a))],
              ["sMAPE %", fmt((200 * Math.abs(e)) / (a + f))],
              [
                "MASE · scale " + fmt(scale),
                fmt(scale > 0 ? Math.abs(e) / scale : null),
              ],
              [
                "Direction matches",
                Math.sign(f - b) === Math.sign(a - b) ? "Yes" : "No",
              ],
              [
                "Inside " + fmt(b - width) + " – " + fmt(b + width),
                Math.abs(a - b) <= width ? "Yes" : "No",
              ],
              ["Width", fmt(2 * width)],
              [
                "Gain vs naive %",
                fmt(b === a ? null : 100 * (1 - Math.abs(e) / Math.abs(a - b))),
              ],
            ]}
          />
        </>
      ) : (
        <p role="alert">
          Use positive levels and a nonnegative forecast with at most six
          decimal places. Earlier observations may have no previous period.
        </p>
      )}
      <label>
        Historical window · {tail.length} observations
        <input
          type="range"
          min="2"
          max={Math.max(2, Math.min(index + 1, 12))}
          value={windowSize}
          onChange={(e) => window(+e.target.value)}
        />
      </label>
      <p>
        One-step naive forecast {fmt(x.value)}. Seasonal naive repeats{" "}
        {fmt(
          h.find((o) => o.period === shift(x.period, quarterly ? -9 : -11))
            ?.value,
        )}{" "}
        from the corresponding season. Window drift adds the average change{" "}
        {fmt((tail.at(-1)! - tail[0]) / (tail.length - 1))} to the last level
        for {fmt(x.value + (x.value - tail[0]) / (tail.length - 1))}. Using
        stored levels through {x.period} · moving average {fmt(mean)} · linear
        trend next period {fmt(mean + slope * (tail.length - mid))} · last
        difference {fmt(tail.at(-1)! - tail.at(-2)!)}. These are teaching
        examples. Regression fits a least-squares line against period number.
      </p>
    </>
  );
}
export function Methods({ archive, code, runs }: Data) {
  const { q, change } = useChoice();
  const h = archive.history.filter((o) => o.kind === "official current"),
    last = h[h.length - 1];
  const period = h.find((o) => o.period === q.get("period")) ?? last;
  const model =
    Object.keys(library).find((k) => k === q.get("model")) ?? "naive";
  const [name, simple, technical, min] = library[model];
  const matches = runs.filter(
    (r) => r.model === model && qualify(r) !== "Insufficient",
  );
  const [origin, pick] = useState(0);
  const run =
    matches.find((r) => r.horizon === Number(q.get("horizon"))) ??
    matches.at(-1);
  const point = run?.rows[Math.min(origin, run.rows.length - 1)];
  const available = archive.history.filter(
    (o) => point && o.period <= point.origin && o.period >= (run?.start ?? ""),
  );
  const differences = available
    .slice(1)
    .map((o, i) => o.value - available[i].value);
  const recent = differences.slice(-3);
  const average = recent.reduce((s, v) => s + v, 0) / recent.length;
  return (
    <>
      <Box
        title={code.toUpperCase() + " · " + last.frequency + " · " + unit(code)}
      >
        <p>{notes[code]}</p>
        {code === "wpi" && (
          <a href="https://eaindustry.nic.in/linking_factor2223.asp">
            OEA linking methodology
          </a>
        )}
        {code === "iip" && (
          <a href="https://microdata.gov.in/nada/index.php/catalog/299/download/6676">
            MoSPI linking methodology
          </a>
        )}
        <p>
          Base {last.base} ·{" "}
          <a href={last.source}>
            {code === "wpi" ? "OEA via " : ""}MoSPI source
          </a>
          . Changes use matched calendar periods. Index levels are relative to a
          base of 100.
        </p>
        <Select
          label="Historical observation"
          value={period.period}
          options={h.map((o) => o.period)}
          onChange={(period) => change({ period })}
        />
        <Calculator
          key={period.period}
          h={h}
          index={h.indexOf(period)}
          quarterly={code === "gdp"}
        />
      </Box>
      <Box title="Forecasting model library">
        <p>
          V4 tests monthly levels at 1, 3, 6 and 12 months and GDP at 1, 2 and 4
          quarters. Availability depends on the selected series and training
          length. Monthly history can include linked levels. GDP uses only the
          current price base.
        </p>
        <p>
          Release-aware linear regression is experimental. Wholesale price
          changes can help explain CPI and complete-quarter industrial activity
          can inform GDP. Neither has enough archived releases here to estimate
          reliable historical performance.
        </p>
        <Select
          label="Model"
          options={Object.keys(library)}
          value={model}
          onChange={(model) => {
            pick(0);
            change({ model });
          }}
        />
        <h3>
          <strong>{name}</strong> · {simple}
        </h3>
        <p>{technical}</p>
        <p>
          Minimum input levels (monthly / quarterly) · {min}. Multi-step models
          may need additional data. Each horizon must independently qualify.
        </p>
        {matches.length ? (
          <div className="controls">
            {matches.map((r) => (
              <Link
                key={r.id}
                href={
                  "/report-card?indicator=" +
                  code +
                  "&model=" +
                  model +
                  "&suite=" +
                  r.suite +
                  "&horizon=" +
                  r.horizon +
                  "&run=" +
                  r.id
                }
              >
                {displayName(r.suite)} · h{r.horizon} · {qualify(r)}
              </Link>
            ))}
          </div>
        ) : (
          <p>
            No eligible evaluation for this indicator. Choose another model or
            indicator.
          </p>
        )}
        {run && point && (
          <>
            <p>
              Configuration · {run.config} · horizon {run.horizon}
            </p>
            {["rf", "xgboost"].includes(model) && (
              <p>
                Feature illustration from the currently stored history through
                the chosen origin · last change {fmt(differences.at(-1))},
                three-change mean {fmt(average)}, and same-season lagged change{" "}
                {fmt(differences.at(code === "gdp" ? -4 : -12))}. These inputs
                illustrate the feature construction. The prediction below comes
                from the saved run.
              </p>
            )}
            <label>
              Explore expanding-window origins
              <input
                type="range"
                min={0}
                max={run.rows.length - 1}
                value={Math.min(origin, run.rows.length - 1)}
                onChange={(e) => pick(+e.target.value)}
              />
            </label>
            <p>
              Training {run.start} through {point.origin}. Later periods
              excluded from fitting. Target {point.target} · prediction{" "}
              {fmt(point.prediction)} · actual {fmt(point.actual)} · error{" "}
              {fmt(point.error)}. Interval method{" "}
              {point.method || "unavailable"}.
            </p>
          </>
        )}
        <p>
          An expanding window retains earlier observations. A rolling window
          drops its oldest observations. These tests use expanding windows and
          revised history. A point-in-time test must also exclude releases and
          revisions unavailable at the origin. Publication delays and sparse
          archives limit that test here. Prospective scoring waits for a
          verified publication after issuance.
        </p>
      </Box>
      <div id="metrics">
        <Box title="How to read errors">
          <p>
            Use the calculator above to change A (actual) and F (forecast).
            Positive e = F − A indicates an overshoot.
          </p>
          {Object.entries(help).map(([key, text]) => (
            <details key={key} open={q.get("metric") === key}>
              <summary>{key.replace("_", " ").toUpperCase()}</summary>
              {text}
            </details>
          ))}
          <p>
            Prediction ranges use baseline distributions, state-space estimates
            or calibrated past errors. Insufficient calibration leaves gaps. At
            least five eligible forecasts permit reporting and twelve permit
            matched comparisons.
          </p>
        </Box>
      </div>
    </>
  );
}
