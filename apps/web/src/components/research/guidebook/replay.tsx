"use client";
import { useState } from "react";
import { type Run, type Point, type Obs, type Data, fmt, unit } from "../math";
import { Trace } from "@/components/forecasting/studio/spark";
import { eligible, training } from "./evidence";
import { period } from "@/components/intelligence/life/math";
import { library } from "./models";
export function HistoryPlot({
  history,
  r,
  p,
  phase = 2,
}: {
  history: Obs[];
  r: Run;
  p: Point;
  phase?: number;
}) {
  const h = training(history, r, p);
  if (!h.length || h.at(-1)?.period !== p.origin)
    return <p>Source history cannot be matched through this origin.</p>;
  return (
    <div className="studio">
      <Trace
        key={r.id + p.origin}
        data={h.slice(-18).map((x) => ({ date: x.period, value: x.value }))}
        target={p.target}
        origin={p.origin}
        caption={h[0].unit}
        marks={[
          ...(phase >= 1 ? [{ label: "Estimate", value: p.prediction }] : []),
          ...(phase >= 2 && p.actual !== null
            ? [{ label: "Actual", value: p.actual }]
            : []),
        ]}
      />
      <small>
        Last {Math.min(18, h.length)} of {h.length} matched periods through the
        origin · latest archive
      </small>
    </div>
  );
}
export function Replay(data: Data) {
  const { code, runs } = data,
    list = runs.filter((x) => eligible(x, code));
  const [id, pick] = useState(
    list.find((r) => r.model === "xgboost" && r.horizon === 1)?.id,
  );
  const r = list.find((r) => r.id === id) ?? list.at(-1);
  if (!r) return <p>No complete historical run is available.</p>;
  return (
    <>
      <h2>Could we have seen it coming?</h2>
      <p>
        Pause at an earlier date. Reveal the stored forecast, then compare it
        with the outcome. No model is fitted here.
      </p>
      <div className="row">
        <label>
          Historical model
          <select
            value={r.model}
            onChange={(e) => {
              const group = list.filter((x) => x.model === e.target.value);
              pick(
                (
                  group.find(
                    (x) => x.horizon === r.horizon && x.suite === r.suite,
                  ) ?? group[0]
                ).id,
              );
            }}
          >
            {Array.from(new Set(list.map((x) => x.model)))
              .sort()
              .map((m) => (
                <option key={m} value={m}>
                  {library[m]?.[0] ?? m}
                </option>
              ))}
          </select>
        </label>
        <label>
          Horizon and suite
          <select value={r.id} onChange={(e) => pick(+e.target.value)}>
            {list
              .filter((x) => x.model === r.model)
              .map((x) => (
                <option value={x.id} key={x.id}>
                  {x.horizon} {code === "gdp" ? "qtrs" : "mo"} · {x.suite} · #
                  {x.id}
                </option>
              ))}
          </select>
        </label>
      </div>
      <Window key={r.id} data={data} r={r} />
    </>
  );
}
function Window({ data, r }: { data: Data; r: Run }) {
  const [i, set] = useState(0),
    [phase, reveal] = useState(0),
    [rolling, toggle] = useState(false);
  const p = r.rows[i],
    h = training(data.archive.history, r, p),
    n = h.length;
  const move = (v: number) => {
    set(v);
    reveal(0);
  };
  return (
    <div className="duo">
      <div>
        <HistoryPlot history={data.archive.history} r={r} p={p} phase={phase} />
        <label>
          Forecast origin · {period(data.code, p.origin)}
          <input
            type="range"
            min={0}
            max={r.rows.length - 1}
            value={i}
            aria-valuetext={period(data.code, p.origin)}
            onChange={(e) => move(+e.target.value)}
          />
        </label>
        <div className="row">
          <button disabled={!i} onClick={() => move(i - 1)}>
            Previous origin
          </button>
          <button
            disabled={i === r.rows.length - 1}
            onClick={() => move(i + 1)}
          >
            Next origin
          </button>
        </div>
      </div>
      <div className="folio">
        <div className="tagline">
          Retrospective · {i + 1} / {r.rows.length}
        </div>
        <h3>
          {period(data.code, p.origin)} → {period(data.code, p.target)}
        </h3>
        <p>
          Training starts {r.start ?? "unknown"}. The forecast reaches {p.step}{" "}
          {(data.code === "gdp" ? "quarter" : "month") +
            (p.step === 1 ? "" : "s")}{" "}
          ahead.
        </p>
        {phase > 0 && (
          <p>
            Estimate · {fmt(p.prediction)} {unit(data.code)}
          </p>
        )}
        {phase === 2 && (
          <p role="status">
            Recorded · {fmt(p.actual)}. Signed error {fmt(p.error)} · absolute
            error {fmt(Math.abs(p.error!))} {unit(data.code)}.
          </p>
        )}
        <button className="solid" onClick={() => reveal((phase + 1) % 3)}>
          {["Reveal forecast", "Reveal actual", "Replay origin"][phase]}
        </button>
        <details>
          <summary>Compare training windows</summary>
          <div className="row">
            {["Expanding", "Rolling illustration"].map((x, j) => (
              <button
                key={x}
                aria-pressed={rolling === !!j}
                onClick={() => toggle(!!j)}
              >
                {x}
              </button>
            ))}
          </div>
          <div className="segments">
            {h.map((x, j) => (
              <i key={x.period} data-active={!rolling || j >= n - 6} />
            ))}
          </div>
          <p>
            {rolling
              ? "Example only. Keep the most recent six periods and drop older values."
              : "The saved evaluation expands from a fixed start as the origin advances."}{" "}
            {rolling ? Math.min(6, n) : n} matched observations. The stored
            result above stays unchanged.
          </p>
        </details>
        <small>
          Later revisions may be present. This is not a reconstruction of what
          was published at the time.
        </small>
        <a
          href={
            "/report-card?indicator=" +
            data.code +
            "&run=" +
            r.id +
            "&panel=trace&target=" +
            p.target
          }
        >
          Trace this estimate →
        </a>
      </div>
    </div>
  );
}
