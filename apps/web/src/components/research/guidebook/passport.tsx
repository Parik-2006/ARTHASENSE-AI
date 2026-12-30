"use client";
import { useState } from "react";
import {
  download,
  fmt,
  type Data,
  type Run,
  type Point,
  unit,
  shift,
} from "../math";
import { Follow } from "@/components/forecasting/studio/follow";
import { issued } from "@/components/forecasting/studio/rules";
import { indiaStamp } from "@/lib/presentation";
import { period } from "@/components/intelligence/life/math";
import { Steps } from "./journey";
import { HistoryPlot } from "./replay";
import { passport } from "./evidence";
import { library } from "./models";
import { useChoice } from "../ui";
const list = [
  "Original data",
  "Training window",
  "Model",
  "Prediction",
  "Evidence",
  "Outcome",
  "Passport",
];
export function Issued({ data }: { data: Data }) {
  const { q, change } = useChoice();
  const options = data.runs.filter(
    (r) =>
      r.kind === "forecast" &&
      r.rows.length &&
      r.rows.every(
        (p) =>
          issued(r, p.target).includes(p) &&
          p.step >= 1 &&
          p.step <= r.horizon &&
          p.target === shift(p.origin, p.step * (data.code === "gdp" ? 3 : 1)),
      ),
  );
  const run =
    options.find((r) => String(r.id) === q.get("issue")) ??
    options.find((r) => r.model === q.get("model")) ??
    options[0];
  if (!run)
    return (
      <p>
        No supported issued forecast is available. Review the release ledger
        below.
      </p>
    );
  const index = run.rows.findIndex(
    (p) =>
      p.target === q.get("target") &&
      (!q.has("event") || p.status === q.get("event")) &&
      (!q.has("release") || p.publication === q.get("release")),
  );
  const p = run.rows[Math.max(index, 0)];
  return (
    <>
      <h2>What happened after issue?</h2>
      <p>
        These estimates were stored before the outcome. A verified publication
        must follow issuance. Historical tests above use a different evidence
        policy.
      </p>
      <div className="row">
        <label>
          Issued forecast
          <select
            value={run.id}
            onChange={(e) =>
              change({
                issue: e.target.value,
                target: "",
                event: "",
                release: "",
              })
            }
          >
            {options.map((r) => (
              <option key={r.id} value={r.id}>
                {library[r.model]?.[0]} · #{r.id} · {indiaStamp(r.issued)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Target and release
          <select
            value={Math.max(index, 0)}
            onChange={(e) => {
              const v = run.rows[+e.target.value];
              change({
                target: v.target,
                event: v.status,
                release: v.publication ?? "",
              });
            }}
          >
            {run.rows.map((p, i) => (
              <option key={i} value={i}>
                {period(data.code, p.target)} · {p.status} ·{" "}
                {p.publication?.slice(0, 10) ?? "—"}
              </option>
            ))}
          </select>
        </label>
      </div>
      {((q.has("issue") && q.get("issue") !== String(run.id)) ||
        (q.has("target") && index < 0)) && (
        <p role="alert">
          Requested issue unavailable. Showing the selection above.
        </p>
      )}
      <div className="datum">
        Original estimate · {fmt(p.prediction)} {unit(data.code)} ·{" "}
        {p.status === "pending" ? "Awaiting official release" : p.status}
      </div>
      <Follow
        key={run.id + p.target}
        item={{ id: run.id, code: data.code, target: p.target }}
      />
      <Passport key={run.id + "-" + index} data={data} r={run} p={p} />
    </>
  );
}
export function Passport({ data, r, p }: { data: Data; r: Run; p: Point }) {
  const [i, set] = useState(0),
    [all, toggle] = useState(false);
  const { archive, code, runs } = data,
    record = passport(code, r, p, runs, archive.history);
  const m = library[r.model],
    historical = r.kind === "backtest";
  const filename = code + "-" + r.id + "-" + p.origin + "-" + p.target;
  const snapshot = () => ({
    ...record,
    generated_utc: new Date().toISOString(),
  });
  function json() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [JSON.stringify(snapshot(), (_, v) => (v === undefined ? null : v), 2)],
        { type: "application/json" },
      ),
    );
    a.download = filename + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const sections = [
    <p key="data">
      {record.series ?? "Series not matched"} · {record.frequency} ·{" "}
      {record.unit}. Base {record.base}. {record.history_kinds}.{" "}
      {record.source && <a href={record.source}>Source at origin ↗</a>} Older
      linked indices can differ in composition.
      {record.origin_level != null && (
        <>
          {" "}
          Origin level · {fmt(record.origin_level)}. {record.origin_kind} ·{" "}
          {record.origin_release}.
        </>
      )}
    </p>,
    <p key="window">
      {record.earliest_matched ?? "Unknown"} through{" "}
      {record.latest_matched ?? "unknown"} · {record.matched_history_count}{" "}
      archive levels matched by period and input release. The fitted feature row
      count is unavailable. No missing points were filled here. A historical
      origin can include later revisions.
    </p>,
    <div key="model">
      <p>
        {m?.[0] ?? r.model} · {m?.[1]} {m?.[2]}
      </p>
      <details>
        <summary>Stored configuration</summary>
        {r.config} · seed {r.seed ?? "unavailable"} · version {r.version}
      </details>
    </div>,
    <div key="point">
      <div className="big">{fmt(p.prediction)}</div>
      <p>
        {record.unit} · {period(code, p.target)} · {p.step}{" "}
        {(code === "gdp" ? "quarter" : "month") + (p.step === 1 ? "" : "s")}{" "}
        ahead. {historical ? "Evaluation created" : "Issued"}{" "}
        {indiaStamp(r.issued)}.
      </p>
      <p>
        80% range ·{" "}
        {p.lo80 == null || p.hi80 == null
          ? "unavailable"
          : fmt(p.lo80) + " to " + fmt(p.hi80)}{" "}
        · 95% range ·{" "}
        {p.lo95 == null || p.hi95 == null
          ? "unavailable"
          : fmt(p.lo95) + " to " + fmt(p.hi95)}
        . {p.method ?? "No method recorded"}
      </p>
    </div>,
    <div key="evidence">
      {record.evaluation_run ? (
        <p>
          Retrospective run #{record.evaluation_run} · {record.qualification} ·{" "}
          {record.eligible} origins. MAE {fmt(record.mae)} and RMSE{" "}
          {fmt(record.rmse)} {unit(code)}. Matched naive MAE{" "}
          {fmt(record.naive_mae)}. This does not score an outstanding forecast.
        </p>
      ) : (
        <p>
          No unique matching backtest for this exact configuration, snapshot and
          step. No score substituted.
        </p>
      )}
    </div>,
    <div key="outcome">
      {record.actual == null ? (
        <p>
          {p.status === "pending"
            ? "Awaiting official release."
            : "No qualifying observation."}{" "}
          No verified future publication date is supplied.
        </p>
      ) : (
        <p>
          {historical ? "Historical actual" : p.status} · {fmt(record.actual)}{" "}
          {unit(code)} for {p.target}. Prediction minus actual ={" "}
          {fmt(record.signed_error)} ·{" "}
          {record.signed_error === 0
            ? "exact"
            : record.signed_error! > 0
              ? "above"
              : "below"}
          . Absolute miss {fmt(record.absolute_error)}.{" "}
          {record.inside80 !== null &&
            (record.inside80 ? "Inside" : "Outside") + " the 80% range."}{" "}
          {p.publication && indiaStamp(p.publication)}
        </p>
      )}
    </div>,
    <p key="pass">
      Run #{r.id} · origin {p.origin} · target {p.target}. These keys identify
      the stored point. Individual row and experiment identifiers are not
      supplied separately. The record below includes available inputs and
      provenance.
    </p>,
  ];
  return (
    <section className="pass">
      <div className="tagline">
        {historical ? "Historical replay" : "Issued forecast"} ·{" "}
        {code.toUpperCase()} · {m?.[0]} · #{r.id}
      </div>
      <h2>Follow a prediction</h2>
      <div className="duo">
        <Steps title="Prediction journey" list={list} i={i} set={set} />
        <div className="folio">
          <div className="tagline">
            Step {i + 1} of 7 · {list[i]}
          </div>
          {sections[i]}
          <HistoryPlot
            history={archive.history}
            r={r}
            p={{ ...p, actual: record.actual }}
            phase={i < 3 ? 0 : i < 5 ? 1 : 2}
          />
          <div className="row">
            <button disabled={!i} onClick={() => set(i - 1)}>
              Previous step
            </button>
            <button
              className="solid"
              disabled={i === 6}
              onClick={() => set(i + 1)}
            >
              Next step
            </button>
            <button onClick={() => set(6)}>View complete evidence</button>
          </div>
        </div>
      </div>
      <div className="row">
        <button aria-expanded={all} onClick={() => toggle(!all)}>
          Evidence passport
        </button>
        <button onClick={() => download(filename, [snapshot()])}>
          Passport CSV
        </button>
        <button onClick={json}>Passport JSON</button>
        <a
          href={"/forecasting/" + code + "?model=" + r.model + "&view=research"}
        >
          Forecast Explorer →
        </a>
      </div>
      {(i === 6 || all) && (
        <div className="folio">
          <h3>Forecast evidence passport</h3>
          <dl className="facts">
            {Object.entries(record).map(([key, value]) => (
              <div key={key}>
                <dt>{key.replaceAll("_", " ")}</dt>
                <dd>{value == null ? "Unavailable" : String(value)}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}
