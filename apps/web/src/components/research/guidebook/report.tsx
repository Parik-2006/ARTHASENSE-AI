"use client";
import { useState, useRef } from "react";
import {
  type Run,
  type Data,
  type Point,
  fmt,
  download,
  unit,
  qualify,
} from "../math";
import { useChoice } from "../ui";
import { period } from "@/components/intelligence/life/math";
import { inside, examples, advantage, summarize } from "./evidence";
import { HistoryPlot } from "./replay";
import { Issued, Passport } from "./passport";
import { library } from "./models";
import { tolerance } from "@/components/forecasting/studio/rules";
type Props = { data: Data; r: Run; rows: Point[]; b?: Run };
const pages = [
  "Overview",
  "Follow a prediction",
  "When AI gets it wrong",
  "Issued forecasts",
];
const keys = ["overview", "trace", "misses", "issued"];
export function Report(props: Props) {
  const { r, b, data, rows } = props,
    { code } = data;
  const { q, change } = useChoice();
  const tab = Math.max(0, keys.indexOf(q.get("panel") ?? ""));
  const idx = rows.findIndex((p) => p.target === q.get("target")),
    i = idx < 0 ? rows.length - 1 : idx,
    p = rows[i];
  function choose(j: number) {
    change({ target: rows[j].target });
  }
  const gain = advantage(r, b);
  const limited = qualify(r) !== "Rankable" || code === "gdp";
  const summary = (
    <>
      <div className="tagline">
        Retrospective · revised history · {r.rows.length} targets
      </div>
      <h2>How close was {library[r.model]?.[0] ?? r.model}?</h2>
      <div className="big">
        {fmt(r.metrics.mae)} <small>{unit(code)}</small>
      </div>
      <p>
        Average absolute miss for {code.toUpperCase()} levels {r.horizon}{" "}
        {(code === "gdp" ? "quarter" : "month") + (r.horizon === 1 ? "" : "s")}{" "}
        ahead across the complete run.
      </p>
      <p>
        {limited
          ? "Limited evidence. Too few common periods to rank models."
          : r.model === "naive"
            ? "This reference repeats the last observed level."
            : gain == null
              ? "No compatible positive baseline error."
              : Math.abs(gain) < 1e-8
                ? "The average miss matched the naive benchmark."
                : "The average miss was " +
                  fmt(Math.abs(gain)) +
                  "% " +
                  (gain > 0 ? "smaller" : "larger") +
                  " than the last-value baseline."}
      </p>
      <small>
        Historical results cannot guarantee future accuracy. Date filters change
        the chart and examples only.
      </small>
    </>
  );
  return (
    <div className="book life">
      <div className="row tabs">
        {pages.map((x, j) => (
          <button
            key={x}
            aria-pressed={j === tab}
            onClick={() =>
              change({
                panel: keys[j],
                target: j === 3 || tab === 3 ? "" : (p?.target ?? ""),
                event: "",
                issue: "",
                release: "",
              })
            }
          >
            {x}
          </button>
        ))}
        <a
          onClick={() => {
            document
              .querySelector<HTMLDetailsElement>("#full-evidence")
              ?.setAttribute("open", "");
          }}
          href="#full-evidence"
        >
          Research ↓
        </a>
      </div>
      {tab === 3 ? (
        <Issued data={data} />
      ) : !p ? (
        <p role="alert">Choose a valid target range in Research.</p>
      ) : (
        <>
          {idx < 0 && q.has("target") && (
            <p role="alert">
              Target outside this selection. Showing the latest available
              target.
            </p>
          )}
          {tab === 0 ? (
            <div className="duo">
              <div>
                {summary}
                {p.actual != null && (
                  <p className="worked">
                    <strong>{period(code, p.target)}</strong> · Estimated{" "}
                    {fmt(p.prediction)}, recorded {fmt(p.actual)}. The gap was{" "}
                    {fmt(Math.abs(p.prediction - p.actual))} {unit(code)}.
                  </p>
                )}
              </div>
              <Chart key={r.id} {...props} index={i} select={choose} />
            </div>
          ) : null}
          <div className="row">
            <label>
              Inspect target
              <select value={i} onChange={(e) => choose(+e.target.value)}>
                {rows.map((x, j) => (
                  <option value={j} key={j}>
                    {period(code, x.target)}
                  </option>
                ))}
              </select>
            </label>
            <span>
              {period(code, p.origin)} → {period(code, p.target)} · forecast{" "}
              {fmt(p.prediction)} · actual {fmt(p.actual)} · error{" "}
              {fmt(p.error)} {unit(code)} (
              {p.error! > 0 ? "above" : p.error! < 0 ? "below" : "exact"})
            </span>
            {tab !== 1 && (
              <button
                onClick={() => change({ panel: "trace", target: p.target })}
              >
                Trace this prediction
              </button>
            )}
          </div>
          {tab === 1 ? (
            <Passport data={data} r={r} p={p} key={r.id + p.target} />
          ) : tab === 2 ? (
            <Mistakes {...props} index={i} select={choose} />
          ) : null}
        </>
      )}
    </div>
  );
}
type Inspect = Props & { index: number; select: (j: number) => void };
function Chart({ data, r, rows, index, select }: Inspect) {
  const [actual, a] = useState(true),
    [forecast, f] = useState(true),
    [bands, b] = useState(true);
  const dialog = useRef<HTMLDialogElement>(null);
  const has = rows.some((p) => p.lo80 != null && p.hi80 != null);
  const values = rows
    .flatMap((p) => [
      p.prediction,
      p.actual,
      ...(bands ? [p.lo80, p.hi80] : []),
    ])
    .filter((v): v is number => v !== null);
  const low = Math.min(...values),
    high = Math.max(...values);
  const x = (j: number) =>
      rows.length === 1 ? 270 : 16 + (508 * j) / (rows.length - 1),
    y = (v: number) =>
      high === low ? 100 : 172 - (144 * (v - low)) / (high - low);
  const p = rows[index];
  const content = (
    <div className="folio night">
      <div className="row">
        <button
          disabled={!forecast}
          aria-pressed={actual}
          onClick={() => a(!actual)}
        >
          Actual
        </button>
        <button
          disabled={!actual}
          aria-pressed={forecast}
          onClick={() => f(!forecast)}
        >
          Forecast
        </button>
        <button
          disabled={!has}
          aria-pressed={bands && has}
          onClick={() => b(!bands)}
        >
          80% range
        </button>
      </div>
      <svg
        viewBox="0 0 540 200"
        aria-hidden="true"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          select(
            Math.max(
              0,
              Math.min(
                rows.length - 1,
                Math.round(
                  ((((e.clientX - rect.left) * 540) / rect.width - 16) *
                    (rows.length - 1)) /
                    508,
                ),
              ),
            ),
          );
        }}
      >
        {[28, 100, 172].map((t) => (
          <path key={t} stroke="#40716d" d={"M16 " + t + "H524"} />
        ))}
        {bands &&
          rows.map((z, j) =>
            z.lo80 != null && z.hi80 != null ? (
              <line
                key={j}
                x1={x(j)}
                x2={x(j)}
                y1={y(z.lo80)}
                y2={y(z.hi80)}
                stroke="#94e8dd"
                strokeWidth={Math.min(16, 450 / rows.length)}
                opacity=".27"
              />
            ) : null,
          )}
        <path
          d={"M" + x(index) + " 8V192"}
          stroke="white"
          strokeDasharray="3 4"
        />
        {(["actual", "prediction"] as const).map(
          (key, k) =>
            (k ? forecast : actual) && (
              <g key={key} color={k ? "#ffca83" : "#87e6d5"}>
                <polyline
                  points={rows.map((z, j) => x(j) + "," + y(z[key]!)).join(" ")}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeDasharray={k ? "7 5" : undefined}
                />
                <circle
                  cx={x(index)}
                  cy={y(p[key]!)}
                  r={k ? 5 : 7}
                  fill="currentColor"
                />
              </g>
            ),
        )}
      </svg>
      <div className="ends">
        <span>{period(data.code, rows[0].target)}</span>
        <span>{period(data.code, rows.at(-1)!.target)}</span>
      </div>
      <input
        aria-label="Inspect predicted and actual values"
        type="range"
        max={rows.length - 1}
        min="0"
        value={index}
        aria-valuetext={period(data.code, p.target)}
        onChange={(e) => select(+e.target.value)}
      />
      <p aria-live="polite">
        {period(data.code, p.target)} · solid actual {fmt(p.actual)} · dashed
        estimate {fmt(p.prediction)} · {unit(data.code)}.{" "}
        {bands && p.lo80 != null && p.hi80 != null
          ? "80% range " + fmt(p.lo80) + " – " + fmt(p.hi80)
          : !has
            ? "Range unavailable."
            : ""}
      </p>
      <div className="row">
        <button
          onClick={() => {
            a(true);
            f(true);
            b(true);
            select(rows.length - 1);
          }}
        >
          Reset chart
        </button>
        <button
          onClick={() =>
            download(
              "chart-" + r.id,
              rows.map((z) => ({
                indicator: data.code,
                run: r.id,
                model: r.model,
                unit: unit(data.code),
                horizon: r.horizon,
                ...z,
              })),
            )
          }
        >
          Chart CSV
        </button>
      </div>
      <details>
        <summary>Chart values</summary>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Target</th>
                <th>Actual</th>
                <th>Estimate</th>
                <th>Error</th>
                <th>80% bounds</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((z) => (
                <tr key={z.target}>
                  <th>{z.target}</th>
                  <td>{fmt(z.actual)}</td>
                  <td>{fmt(z.prediction)}</td>
                  <td>{fmt(z.error)}</td>
                  <td>
                    {fmt(z.lo80)} / {fmt(z.hi80)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
  return (
    <div>
      {content}
      <button onClick={() => dialog.current?.showModal()}>Expand chart</button>
      <dialog ref={dialog} aria-label="Expanded historical chart">
        <button onClick={() => dialog.current?.close()}>Close chart</button>
        {content}
      </dialog>
    </div>
  );
}
function Mistakes({ data, r, b, rows, index, select }: Inspect) {
  const p = rows[index],
    { code } = data;
  const [abs, set] = useState(false);
  const stats = examples(rows, code, b),
    ref = b?.rows.find((x) => x.target === p.target);
  const max = Math.max(...rows.map((x) => Math.abs(x.error!))) || 1;
  const within = inside(p.actual, p.lo80, p.hi80);
  return (
    <>
      <h2>When AI gets it wrong</h2>
      <p>
        These examples deliberately include extremes. The full distribution
        below covers {rows.length} selected targets for {library[r.model]?.[0]}.
      </p>
      <div className="row">
        {Object.entries(stats.choices).map(([label, v]) => (
          <button
            key={label}
            disabled={!v}
            onClick={() => v && select(rows.indexOf(v))}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="duo">
        <HistoryPlot history={data.archive.history} r={r} p={p} />
        <div>
          <div className="tagline">
            {period(code, p.target)} · absolute miss
          </div>
          <div className="big">
            {fmt(Math.abs(p.error!))} <small>{unit(code)}</small>
          </div>
          <p>
            {p.error! > 0
              ? "The estimate was above the recorded level."
              : p.error! < 0
                ? "The estimate was below the recorded level."
                : "The estimate matched the level."}{" "}
            {within === null
              ? "No 80% interval."
              : (within ? "Inside" : "Outside") +
                " the 80% range " +
                fmt(p.lo80) +
                " – " +
                fmt(p.hi80) +
                "."}
          </p>
          {ref && (
            <p>
              Matched naive · {fmt(ref.prediction)} · absolute error{" "}
              {fmt(Math.abs(ref.error!))}.
            </p>
          )}
          <p>
            A miss alone cannot explain its cause. A change in trend, a shock or
            a revised reading could matter. These are possibilities only.
          </p>
          <a
            onClick={() => {
              document
                .querySelector<HTMLDetailsElement>("#full-evidence")
                ?.setAttribute("open", "");
            }}
            href="#full-evidence"
          >
            Open complete evaluation ↓
          </a>
        </div>
      </div>
      <h3>Across the selection</h3>
      <p>
        {stats.over} above · {stats.under} below · {stats.ties} within ±
        {tolerance(code)} {unit(code)}. Mean absolute miss{" "}
        {fmt(summarize(rows.map((x) => x.error!))?.mae)}.
      </p>
      <button aria-pressed={abs} onClick={() => set(!abs)}>
        Absolute errors
      </button>
      <div className="errorbars" aria-label="Pick a target by error">
        {rows.map((x, j) => {
          const v = abs ? Math.abs(x.error!) : x.error!;
          return (
            <button
              key={j}
              aria-pressed={j === index}
              aria-label={x.target + " error " + fmt(v)}
              onClick={() => select(j)}
            >
              <i
                style={{
                  height: (Math.abs(v) * 48) / max + "%",
                  top: v >= 0 ? 50 - (v * 48) / max + "%" : "50%",
                  background: v < 0 ? "#c87d39" : "var(--accent)",
                }}
              />
            </button>
          );
        })}
      </div>
      <small>
        Earliest to latest. Choose a bar to inspect the target.{" "}
        {abs ? "Height shows distance." : "Above zero means overprediction."}
      </small>
    </>
  );
}
