import { useState, useEffect } from "react";
import { type Run, type Code, codes, unit, fmt } from "@/components/research/math";
import { period } from "@/components/intelligence/life/math";
import { eligible, baseline, examples, outcome, related, summarize } from "@/components/research/guidebook/evidence";
import { validRuns } from "@/components/research/validation";
import { issued, methods, peers } from "@/lib/ask/review";
import type { Collection } from "@/lib/ask/evidence";
export function Review({ code: initial, data, model }: { code?: Code; data: Collection[]; model?: string }) {
  const [code, choose] = useState<Code>(initial ?? "cpi");
  const [records, set] = useState<Run[] | null>(null),
    [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/ask/records?series=" + code, { signal: controller.signal })
      .then((r) => r.json())
      .then((body) => {
        if (!controller.signal.aborted) set(validRuns(body) ? body : []);
      })
      .catch(() => {
        if (!controller.signal.aborted) set([]);
      });
    return () => controller.abort();
  }, [code, attempt]);
  return (
    <section>
      <label>
        Inspect model forecasts · levels only
        <select
          value={code}
          onChange={(e) => {
            set(null);
            choose(e.target.value as Code);
          }}
        >
          {codes.map((c) => (
            <option key={c} value={c}>
              {c.toUpperCase()}
            </option>
          ))}
        </select>
      </label>
      {!records ? (
        <p role="status">Checking stored runs…</p>
      ) : records.length ? (
        <ReviewBody runs={records} code={code} data={data} model={model} />
      ) : (
        <button
          onClick={() => {
            set(null);
            retry(attempt + 1);
          }}
        >
          Retry evidence
        </button>
      )}
    </section>
  );
}
function ReviewBody({ runs, code, data, model }: { runs: Run[]; code: Code; data: Collection[]; model?: string }) {
  const all = issued(runs, code),
    [index, pick] = useState(
      Math.max(
        0,
        all.findIndex((x) => x.r.model === model),
      ),
    ),
    [peer, compare] = useState(0);
  const [sample, select] = useState("Largest miss");
  const [selected, change] = useState(0);
  if (!all.length) return <p>No verified issued records available.</p>;
  const unmatched = model && !all.some((x) => x.r.model === model);
  const a = all[index],
    { r, p } = a,
    others = peers(all, a),
    other = others[peer];
  const previous = data
    .find((x) => x.code === code)
    ?.rows.find((x) => x.period === p.origin && x.indexSource && r.inputs.includes(x.indexSource.releaseKey));
  const ev = related(code, r, p, runs);
  const history = runs.filter((x) => eligible(x, code) && x.model === r.model);

  const back = history.find((x) => x.id === selected) ?? ev ?? history[0];
  const base = back && baseline(back, runs, code),
    stats = back && summarize(back.rows.map((x) => x.error!));
  const cases = back && examples(back.rows, code, base);
  const miss = cases?.choices[sample as keyof typeof cases.choices];
  const ref = base?.rows.find((x) => x.origin === miss?.origin && x.target === miss?.target);
  const resolved = all.filter((x) => outcome(x.p, x.r) !== null).length;
  return (
    <>
      <p>
        {unmatched && <strong>Requested method has no issued target here. Showing another stored example. </strong>}
        {all.length} issued targets · {all.filter((x) => x.p.status === "pending").length} pending · {resolved} eligible
        outcomes. {resolved === 0 && "No prospective accuracy yet."}
      </p>
      <label>
        Model and target
        <select
          value={index}
          onChange={(e) => {
            pick(+e.target.value);
            compare(0);
            change(0);
            select("Largest miss");
          }}
        >
          {all.map(({ r, p }, i) => (
            <option value={i} key={i}>
              {r.model} · {period(code, p.target)} · Run {r.id}
            </option>
          ))}
        </select>
      </label>
      <h2>
        {fmt(p.prediction)} {unit(code)} ·{" "}
        {p.status === "pending"
          ? "Prospective result pending"
          : outcome(p, r) !== null
            ? "Eligible outcome"
            : "Unverified"}
      </h2>
      <p>
        From {period(code, p.origin)} to {period(code, p.target)} · {p.step} {code === "gdp" ? "quarter" : "month"}{" "}
        period(s).{" "}
        {previous?.index != null &&
          "Change from " + fmt(previous.index) + " = " + fmt(p.prediction - previous.index) + " " + unit(code) + "."}
      </p>
      <p>
        {p.lo80 != null && p.hi80 != null && p.lo80 <= p.hi80
          ? "80% prediction interval " + fmt(p.lo80) + " to " + fmt(p.hi80)
          : "No validated 80% interval"}
        . An interval is not a measured success rate.
      </p>
      <p>{methods[r.model]} This describes the method. Individual feature contributions are unavailable.</p>
      <details>
        <summary>Inspect run {r.id}</summary>Issued {r.issued} · Snapshot {r.snapshot} · v{r.version} · {r.config}
        <p>{ev ? "Compatible historical evaluation #" + ev.id : "No unique compatible backtest for this step."}</p>
      </details>
      {other ? (
        <>
          <label>
            Compare the same target and origin
            <select value={peer} onChange={(e) => compare(+e.target.value)}>
              {others.map(({ r }, i) => (
                <option key={i} value={i}>
                  {r.model} · #{r.id}
                </option>
              ))}
            </select>
          </label>
          <p>
            {fmt(other.p.prediction)} {unit(code)} · absolute gap {fmt(Math.abs(other.p.prediction - p.prediction))}.{" "}
            {methods[other.r.model]} These differences do not prove why estimates diverged.
          </p>
        </>
      ) : (
        <p>No matched peer.</p>
      )}
      <h2>Historical mistakes</h2>
      {back && stats && cases ? (
        <>
          <label>
            Independent historical replay
            <select
              value={back.id}
              onChange={(e) => {
                change(+e.target.value);
                select("Largest miss");
              }}
            >
              {history.map((x) => (
                <option value={x.id} key={x.id}>
                  #{x.id} · {x.horizon} steps · {x.suite}
                </option>
              ))}
            </select>
          </label>
          <p>
            {base && base.metrics.mae != null && (
              <>
                Naive mean absolute error {fmt(base.metrics.mae)} {unit(code)} on the same origins.{" "}
              </>
            )}
            {back.rows.length} origins · mean absolute error {fmt(stats.mae)} {unit(code)} · {cases.over} above,{" "}
            {cases.under} below, {cases.ties} within tolerance. Revisions may affect this replay.{" "}
            {code === "gdp" ? "Indicative only. No ranking." : ""}
          </p>
          <label>
            Example
            <select value={sample} onChange={(e) => select(e.target.value)}>
              {Object.keys(cases.choices).map((key) => (
                <option key={key}>{key}</option>
              ))}
            </select>
          </label>
          {miss ? (
            <p>
              From {period(code, miss.origin)} to {period(code, miss.target)} · predicted {fmt(miss.prediction)},
              observed {fmt(miss.actual)}, signed error {fmt(miss.error)} {unit(code)}.{" "}
              {ref ? "Naive error " + fmt(ref.error) : "No compatible benchmark"}. One example cannot establish future
              reliability.
            </p>
          ) : (
            <p>No such example in this replay.</p>
          )}
        </>
      ) : (
        <p>Insufficient historical evidence.</p>
      )}
      <div className="actions">
        <a href={"/forecasting/" + code + "?model=" + r.model}>Forecast Explorer</a>
        <a href={"/report-card?indicator=" + code}>Evidence Passport</a>
        <a href="/forecasting/comparison">Model Face-Off</a>
      </div>
    </>
  );
}
