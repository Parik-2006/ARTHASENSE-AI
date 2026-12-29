"use client";
import { useState } from "react";
import Link from "next/link";
import { shift, fmt, type Code } from "@/components/research/math";
import { name, models } from "./rules";
import { forecastMeta } from "@/lib/forecast-meta";

const analogies: Record<string, string> = {
  naive: "Like budgeting next month’s costs from this month’s bill.",
  snaive: "Like planning a festival order from the same season last year.",
  drift: "Like estimating arrival time from your average speed so far.",
  ets: "Like adjusting a shopping budget a little after each receipt.",
  arima: "Like correcting a running estimate after noticing repeated misses.",
  sarima: "Like keeping a separate calendar of recurring seasonal changes.",
  rf: "Like averaging estimates from many different decision trees.",
  xgboost: "Like a series of reviewers who focus on earlier mistakes.",
};
const notes: Record<string, string[]> = {
  naive: [
    "Carry the last reading forward.",
    "A useful benchmark for stable levels. It misses turning points.",
  ],
  snaive: [
    "Repeat the same period last year.",
    "Useful for recurring seasons. A change in trend can make last year misleading.",
  ],
  drift: [
    "Extend the average change from the first reading to the last.",
    "Useful for steady trends. Unusual endpoints can distort the slope.",
  ],
  ets: [
    "Update the previous estimate with each reading.",
    "Recent changes matter more at high weights. A full ETS fit can also model trend or seasons.",
  ],
  arima: [
    "Look at successive changes and earlier forecast errors.",
    "Short patterns can persist. Abrupt changes are hard to extrapolate.",
  ],
  sarima: [
    "Compare with the same season as well as recent changes.",
    "Seasonal repetition helps only while the pattern lasts.",
  ],
  rf: [
    "Average several decision trees.",
    "Lagged changes help capture nonlinear patterns. Forests struggle beyond their training range.",
  ],
  xgboost: [
    "Add small corrections from successive trees.",
    "Each tree addresses earlier errors. Complex patterns may fit noise. Real fits use a learning rate and regularization.",
  ],
};
export function Models({
  code,
  model,
  history,
  available,
}: {
  code: Code;
  model: string;
  history: { period: string; index: number }[];
  available: string[];
}) {
  const [m, choose] = useState(model),
    [weight, set] = useState(50),
    [pos, step] = useState(history.length - 1);
  if (
    !history[pos] ||
    history.length < 2 ||
    history.some(
      (x, i) =>
        !Number.isFinite(x.index) ||
        (i > 0 &&
          shift(history[i - 1].period, code === "gdp" ? 3 : 1) !== x.period),
    )
  )
    return (
      <section className="studio paper" id="models">
        <h2>Meet the models</h2>
        <p>These examples need consecutive observations.</p>
      </section>
    );
  const r = history[pos],
    prev = history[pos - 1],
    season = code === "gdp" ? 4 : 12;
  const seq = history.slice(0, pos + 1).map((x) => x.index),
    last = r.index,
    w = weight / 100;
  const examples: Record<string, number[]> = {
    naive: [last, last],
    drift: [seq[0], last, last + (last - seq[0]) / (seq.length - 1)],
    ets: [last, seq.slice(1).reduce((v, x) => w * x + (1 - w) * v, seq[0])],
    arima: [last, prev?.index, last - prev?.index],
    sarima: [last, seq.at(-1 - season)!, last - seq.at(-1 - season)!],
    snaive: [last, seq.at(-season)!],
    rf: [98, 100, 100 + 6 * w, (298 + 6 * w) / 3],
    xgboost: [100, 100 + 4 * w, 100 + 4 * w - 2 * w],
  };
  const vals = examples[m],
    trees = m === "rf" || m === "xgboost";
  const labels: Record<string, string[]> = {
    naive: ["Latest", "Next estimate"],
    snaive: ["Latest", "Next · year-ago level"],
    drift: ["Start", "Latest", "Next estimate"],
    ets: ["Latest", "Smoothed"],
    arima: ["Current", "Previous", "Difference"],
    sarima: ["Current", "Year ago", "Difference"],
    rf: ["Tree 1", "Tree 2", "Tree 3", "Mean"],
    xgboost: ["Initial", "Add 4 × rate", "Subtract 2 × rate"],
  };
  return (
    <section id="models" className="studio paper">
      <div className="eyeline">Interactive illustrations · no training</div>
      <h2>Meet the models</h2>
      <div className="fline">
        {models.map((k) => (
          <button
            key={k}
            aria-pressed={k === m}
            onClick={() => {
              choose(k);
              set(50);
              step(history.length - 1);
            }}
          >
            {name(k)}
          </button>
        ))}
        <button
          onClick={() => {
            step(history.length - 1);
            set(50);
          }}
        >
          Reset example
        </button>
      </div>
      <div className="pair">
        <div>
          <h3>{name(m)}</h3>
          <p>
            {notes[m][0]} {analogies[m]}
          </p>
          <p>{notes[m][1]}</p>
          <small>
            {trees
              ? "Illustrative values in arbitrary units. These trees do not represent the saved fit."
              : (m === "ets" ? "Simple exponential smoothing · " : "") +
                "Illustration from observed levels through " +
                forecastMeta(code).period(r.period, true) +
                " · " +
                (code === "gdp" ? "₹ crore" : "index points")}
          </small>
          {available.includes(m) ? (
            <Link
              href={"/forecasting/" + code + "?model=" + m + "&view=research"}
            >
              Open stored forecast and configuration ↗
            </Link>
          ) : (
            <p>No issued fit for this indicator.</p>
          )}
          <br />
          <Link href={"/forecasting/comparison?indicator=" + code}>
            Historical tests ↗
          </Link>
        </div>
        {(m === "sarima" && pos < season) ||
        (m === "snaive" && pos < season - 1) ? (
          <p>A full seasonal comparison is unavailable.</p>
        ) : (
          <div className="demo">
            {vals.map((v, i) => (
              <div key={i}>
                <div className="fline">
                  <span>{labels[m][i]}</span>
                  <b>{fmt(v)}</b>
                </div>
                <div className="track">
                  <i
                    style={{
                      width:
                        (100 * Math.abs(v)) /
                          Math.max(
                            1,
                            ...vals.filter(Number.isFinite).map(Math.abs),
                          ) +
                        "%",
                    }}
                  />
                </div>
              </div>
            ))}
            {!trees && (
              <label>
                Observation · {forecastMeta(code).period(r.period, true)}
                <input
                  type="range"
                  min={Math.min(
                    history.length - 1,
                    m === "sarima" ? season : m === "snaive" ? season - 1 : 1,
                  )}
                  max={history.length - 1}
                  value={pos}
                  onChange={(e) => step(+e.target.value)}
                />
              </label>
            )}
            {(trees || m === "ets") && (
              <label>
                {m === "rf"
                  ? "Third tree adjustment"
                  : m === "ets"
                    ? "Smoothing weight"
                    : "Learning rate"}{" "}
                · {weight}%
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={weight}
                  onChange={(e) => set(+e.target.value)}
                />
              </label>
            )}
            <small>
              Bars show magnitude. Differences illustrate inputs, not fitted
              forecasts.
            </small>
          </div>
        )}
      </div>
    </section>
  );
}
