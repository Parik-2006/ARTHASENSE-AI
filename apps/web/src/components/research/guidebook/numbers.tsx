"use client";
import { useState } from "react";
import { fmt, number, power, ratio } from "../math";
import { grow, yearRows, cash } from "@/components/intelligence/life/math";
import { Field, Paths } from "@/components/intelligence/life/controls";
import { inside, summarize } from "./evidence";
const names = [
  "Growth",
  "Inflation",
  "Buying power",
  "Compounding",
  "Forecast error",
  "MAE",
  "RMSE",
  "MASE",
  "Bias",
  "Intervals",
];
const prompts = [
  "How much did the level change?",
  "How much more does the basket cost?",
  "What can a fixed sum buy?",
  "What happens when growth builds on growth?",
  "How far away was the prediction?",
  "How large is a typical miss?",
  "What if one forecast is far off?",
  "How large are errors relative to training changes?",
  "Do errors cancel each other?",
  "How often does a range contain the outcome?",
];
export function Bars({
  values,
  labels,
}: {
  values: number[];
  labels: string[];
}) {
  const max = Math.max(1, ...values.map(Math.abs));
  return (
    <div>
      {values.map((v, i) => (
        <div key={i} className="measure">
          {labels[i]} · <b>{fmt(v)}</b>
          <div>
            <i style={{ width: (Math.abs(v) * 100) / max + "%" }} />
          </div>
        </div>
      ))}
    </div>
  );
}
function Basic({ k }: { k: number }) {
  const [v, set] = useState(
    k === 3
      ? ["1000", "5", "10"]
      : k === 4
        ? ["102", "100"]
        : ["100", "110", "1000"],
  );
  const [cursor, move] = useState<number | null>(null);
  const [a, b, c] = v.map(number),
    n = k === 3 ? Math.min(cursor ?? c, c) : 0;
  const labels = [
    ["Earlier value", "Current value"],
    ["Earlier index", "Later index"],
    ["Earlier index", "Later index", "Amount (₹)"],
    ["Initial value", "Annual rate (%)", "Years"],
    ["Prediction", "Actual"],
  ][k];
  const valid =
    labels.every(
      (_, i) => Number.isFinite(number(v[i])) && Math.abs(number(v[i])) <= 1e9,
    ) &&
    (k === 4 ||
      (k === 3
        ? a >= 0 &&
          b >= -50 &&
          b <= 50 &&
          Number.isInteger(c) &&
          c >= 0 &&
          c <= 20
        : a > 0 && (k === 0 ? b >= 0 : b > 0) && (k !== 2 || c >= 0)));
  const rows = valid && k === 3 ? yearRows(c, (i) => grow(a, b, i)) : [];
  return (
    <div className="duo">
      <div>
        {labels.map((label, i) => (
          <Field
            key={label}
            label={label}
            v={v[i]}
            set={(s) => set(v.map((x, j) => (j === i ? s : x)))}
            min={k === 4 ? -1e9 : k === 3 && i === 1 ? -50 : 0}
            max={k === 3 && i === 1 ? 50 : k === 3 && i === 2 ? 20 : 1e9}
            step={k === 3 && i === 2 ? 1 : 0.1}
            slider={k === 3 && i > 0}
          />
        ))}
      </div>
      {valid ? (
        <div className="folio">
          {k === 3 ? (
            <>
              <Paths
                index={n}
                select={move}
                fmt={fmt}
                lines={[
                  { label: "Compound", vs: rows },
                  {
                    label: "Simple",
                    vs: rows.map((_, j) => a * (1 + (j * b) / 100)),
                  },
                ]}
              />
              <p>
                Compounding applies each change to the new level. Simple growth
                uses the initial value each year. A negative linear
                extrapolation is only arithmetic.
              </p>
              <details>
                <summary>Show steps</summary>
                {fmt(a)} × (1 + {b}/100)^{n} = {fmt(rows[n])}. Simple path ={" "}
                {fmt(a)} × (1 + {n} × {b}/100).
              </details>
            </>
          ) : (
            <>
              <div className="big">
                {k === 4
                  ? fmt(Math.abs(a - b)) + " units"
                  : k === 2
                    ? cash(power(c, a, b)!)
                    : fmt(ratio(b, a)) + "%"}
              </div>
              <p>
                {k === 4
                  ? (a > b
                      ? "Above actual"
                      : a < b
                        ? "Below actual"
                        : "Exact match") +
                    " · signed error " +
                    fmt(a - b)
                  : k === 2
                    ? "In earlier rupees. The original basket would now cost " +
                      cash((c * b) / a) +
                      "."
                    : k === 1
                      ? "The index is a level. Inflation measures its percentage change. A change between two rates is measured in percentage points. " +
                        (b > a
                          ? "A fixed amount buys less."
                          : b < a
                            ? "A fixed amount buys more."
                            : "Buying power is unchanged.")
                      : "Change relative to the starting value."}
              </p>
              <Bars
                values={k === 4 ? [a, b, Math.abs(a - b)] : [a, b]}
                labels={k === 4 ? ["Prediction", "Actual", "Distance"] : labels}
              />
              <details>
                <summary>Show steps</summary>
                {k === 4
                  ? fmt(a) +
                    " − " +
                    fmt(b) +
                    " = " +
                    fmt(a - b) +
                    ". Absolute distance = " +
                    fmt(Math.abs(a - b))
                  : k === 2
                    ? fmt(c) +
                      " × " +
                      fmt(a) +
                      " / " +
                      fmt(b) +
                      " = " +
                      cash(power(c, a, b)!) +
                      ". Reverse the ratio for equivalent spending."
                    : "(" +
                      fmt(b) +
                      " − " +
                      fmt(a) +
                      ") / " +
                      fmt(a) +
                      " × 100 = " +
                      fmt(ratio(b, a)) +
                      "%"}
              </details>
            </>
          )}
        </div>
      ) : (
        <p role="alert">
          Check the inputs. A percentage needs a positive reference. Zero gives
          no denominator and a negative base can reverse the usual
          interpretation. Price indices must be positive.
        </p>
      )}
    </div>
  );
}
export function Errors({ k = 6 }: { k?: number }) {
  const [v, set] = useState(["100", "102", "105", "104", "110", "107"]),
    [train, change] = useState(["90", "93", "94"]);
  const vals = v.map(number),
    errors = [0, 2, 4].map((i) => vals[i + 1] - vals[i]),
    s = summarize(errors, train.map(number));
  return (
    <>
      <div className="row">
        <button onClick={() => set(["100", "102", "105", "104", "110", "150"])}>
          Add an outlier
        </button>
        <button onClick={() => set(["100", "120", "105", "105", "110", "90"])}>
          Cancel opposite errors
        </button>
      </div>
      <div className="duo">
        <div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {["Actual", "Prediction", "Error", "|Error|", "Squared"].map(
                    (x) => (
                      <th key={x}>{x}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {errors.map((x, i) => (
                  <tr key={i}>
                    {[0, 1].map((j) => (
                      <td key={j}>
                        <input
                          type="number"
                          step="any"
                          aria-label={(j ? "Prediction " : "Actual ") + (i + 1)}
                          value={v[i * 2 + j]}
                          onChange={(e) =>
                            set(
                              v.map((t, m) =>
                                m === i * 2 + j ? e.target.value : t,
                              ),
                            )
                          }
                        />
                      </td>
                    ))}
                    <td>{fmt(x)}</td>
                    <td>{fmt(Math.abs(x))}</td>
                    <td>{fmt(x * x)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {k === 7 && (
            <fieldset>
              <legend>Earlier training levels · shared scale example</legend>
              <div className="row">
                {train.map((v, i) => (
                  <label key={i}>
                    Level {i + 1}
                    <input
                      type="number"
                      value={v}
                      onChange={(e) =>
                        change(
                          train.map((t, j) => (j === i ? e.target.value : t)),
                        )
                      }
                    />
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </div>
        {s ? (
          <div className="folio">
            <div className="tagline">{names[k]}</div>
            <div className="big">
              {fmt([s.mae, s.rmse, s.mase, s.bias][k - 5])}
            </div>
            <Bars
              labels={[
                "MAE",
                "RMSE",
                "Absolute error 1",
                "Absolute error 2",
                "Absolute error 3",
              ]}
              values={[s.mae, s.rmse, ...errors.map(Math.abs)]}
            />
            <p>
              {k === 7
                ? s.scale
                  ? "Below 1 means smaller misses than the average training step. At 1 they match and above 1 they are larger. This does not compare two models on the test dates."
                  : "MASE unavailable. Enter three training values with a nonzero change."
                : k === 8
                  ? "Mean signed error " +
                    fmt(s.bias) +
                    ". Positive means high on average. Large opposite errors can hide behind zero bias."
                  : "Errors use prediction minus actual. MAE keeps the original unit. Squaring gives large misses more influence on RMSE."}
            </p>
            <details>
              <summary>Show steps</summary>
              <p>
                MAE = ({errors.map((x) => fmt(Math.abs(x))).join(" + ")}) / 3 ={" "}
                {fmt(s.mae)}. RMSE = √((
                {errors.map((x) => fmt(x * x)).join(" + ")}) / 3) = √
                {fmt(s.mse)} = {fmt(s.rmse)}. Bias = (
                {errors.map((x) => fmt(x)).join(" + ")}) / 3 = {fmt(s.bias)}.
              </p>
              {k === 7 && (
                <p>
                  Scale = (|{train[1]} − {train[0]}| + |{train[2]} − {train[1]}
                  |) / 2 = {fmt(s.scale)}.{" "}
                  {s.scale > 0 &&
                    "MASE = " +
                      fmt(s.mae) +
                      " / " +
                      fmt(s.scale) +
                      " = " +
                      fmt(s.mase)}
                  . Real backtests scale each absolute miss by its own training
                  window’s mean absolute one-step change, then average eligible
                  ratios. Zero scales are skipped.
                </p>
              )}
            </details>
          </div>
        ) : (
          <p role="alert">Complete every pair to calculate errors.</p>
        )}
      </div>
    </>
  );
}
export function RangeLesson() {
  const [width, set] = useState("4"),
    w = number(width),
    vs = [93, 97, 100, 102, 109];
  const valid = w >= 0 && w <= 15,
    points = vs.filter((v) => inside(v, 100 - w, 100 + w));
  return (
    <div className="duo">
      <Field
        label="Distance either side of 100"
        min={0}
        max={15}
        v={width}
        set={set}
        slider
      />
      {valid && (
        <div className="folio night">
          <div className="big">{points.length} of 5 inside</div>
          <svg viewBox="0 0 360 92" aria-hidden="true">
            <rect
              x={180 - w * 10}
              y="8"
              width={20 * w}
              height="72"
              fill="#227569"
            />
            <path d="M180 4V85" stroke="white" />
            {vs.map((v) => (
              <circle
                key={v}
                cx={180 + 10 * (v - 100)}
                cy="44"
                r="6"
                fill={points.includes(v) ? "#92eadb" : "#ffbb76"}
              />
            ))}
          </svg>
          <p>
            Prediction 100 · range {fmt(100 - w)} to {fmt(100 + w)} · mean width{" "}
            {fmt(2 * w)}.
          </p>
          <p>
            Inside · {points.join(", ") || "none"}
            <br />
            Outside ·{" "}
            {vs.filter((v) => !points.includes(v)).join(", ") || "none"}
          </p>
          <details>
            <summary>Show steps</summary>Coverage = {points.length} / 5 ={" "}
            {points.length * 20}%. Wider ranges can cover more outcomes while
            giving less precision. This illustrative coverage is no guarantee
            for the next prediction.
          </details>
        </div>
      )}
    </div>
  );
}
export function Numbers() {
  const [k, pick] = useState(0),
    [id, reset] = useState(0);
  return (
    <>
      <div className="row">
        {names.map((x, j) => (
          <button key={x} aria-pressed={k === j} onClick={() => pick(j)}>
            {x}
          </button>
        ))}
      </div>
      <div className="tagline">Editable illustrations · browser only</div>
      <h2>{prompts[k]}</h2>
      <div key={id}>
        {k < 5 ? (
          <Basic key={k} k={k} />
        ) : k === 9 ? (
          <RangeLesson />
        ) : (
          <Errors k={k} />
        )}
      </div>
      <div className="row">
        <button onClick={() => reset(id + 1)}>Reset numbers</button>
        <a
          href={
            k < 3
              ? "/indicators/cpi"
              : k === 3
                ? "/scenarios#salary"
                : "/report-card?indicator=cpi"
          }
        >
          {k < 3
            ? "Explore the ₹1,000 time machine"
            : k === 3
              ? "Compare salary and lifestyle"
              : "See historical errors"}{" "}
          →
        </a>
      </div>
    </>
  );
}
