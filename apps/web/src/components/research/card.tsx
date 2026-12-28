"use client";
import Link from "next/link";
import {
  type Data,
  type Run,
  comparable,
  qualify,
  fmt,
  download,
  unit,
  ratio,
} from "./math";
import { Box, Select, Plot, Table, useChoice, Links } from "./ui";

function Ledger({ runs, code, archive }: Data) {
  const all = runs
    .filter((r) => r.kind === "forecast")
    .flatMap((r) =>
      r.rows.map((p) => ({
        ...p,
        indicator: code,
        unit: unit(code),
        model: r.model,
        run: r.id,
        issued: r.issued,
        snapshot: r.snapshot,
        base_year: archive.history.at(-1)?.base,
      })),
    )
    .sort((a, b) => a.target.localeCompare(b.target));
  const { q, change } = useChoice();
  const filter = q.get("outcome") || "All";
  const rows = all.filter((p) => filter === "All" || p.status === filter);
  const count = (s: string) =>
    new Set(
      all
        .filter((r) => s === "All" || r.status === s)
        .map((r) => r.run + "-" + r.target),
    ).size;
  const states = [
    "All",
    "pending",
    "published",
    "revised",
    "unverified",
    "excluded",
  ];
  return (
    <Box title={"Prospective tracker · " + code.toUpperCase()}>
      <p>
        Issued points and outcomes by status. Revised releases stay separate.
        Publication must follow issuance. Missing publication evidence prevents
        scoring.
      </p>
      <p>
        {states.map((s) => s + " " + count(s)).join(" · ")} · Evaluated{" "}
        {count("published")}
      </p>
      <div className="controls">
        <Select
          label="Outcome"
          options={states}
          value={filter}
          onChange={(outcome) => change({ outcome })}
        />
        {rows.length > 0 && (
          <button onClick={() => download(code + "-prospective", rows)}>
            Download issued forecasts
          </button>
        )}
      </div>
      <Table
        heads={[
          "Model",
          "Issued",
          "Origin",
          "Target",
          "Step",
          "Forecast",
          "80%",
          "95%",
          "Actual",
          "Status",
          "Error",
          "Published",
          "Run",
        ]}
        rows={rows.map((p) => [
          p.model,
          p.issued,
          p.origin,
          p.target,
          p.step,
          fmt(p.prediction),
          fmt(p.lo80) + " / " + fmt(p.hi80),
          fmt(p.lo95) + " / " + fmt(p.hi95),
          fmt(p.actual),
          p.status,
          fmt(p.error),
          p.publication,
          p.run,
        ])}
      />
      <p>
        Errors in {unit(code)}. Compare first documented estimates separately by
        model and horizon. At least five independent targets are needed.
      </p>
      {Array.from(new Set(all.map((r) => r.model + " · " + r.step))).map(
        (k) => {
          const points = all.filter(
            (p) =>
              p.model + " · " + p.step === k &&
              p.status === "published" &&
              p.error != null,
          );
          const distinct = Array.from(
            new Map(
              points
                .slice()
                .sort((a, b) => Date.parse(b.issued) - Date.parse(a.issued))
                .map((p) => [p.target, p]),
            ).values(),
          );
          return distinct.length >= 5 ? (
            <p key={k}>
              {k} · earliest issue per target · n={distinct.length} · MAE{" "}
              {fmt(
                distinct.reduce((s, p) => s + Math.abs(p.error!), 0) /
                  distinct.length,
              )}
            </p>
          ) : null;
        },
      )}
    </Box>
  );
}

const unique = (a: string[]) => Array.from(new Set(a)).sort();
const metrics = [
  "mae",
  "rmse",
  "mase",
  "smape",
  "bias",
  "coverage_80",
  "coverage_95",
  "width_80",
  "width_95",
];
function gain(r: Run, baseline?: Run) {
  const b = baseline?.metrics.mae,
    m = r.metrics.mae;
  return b && m != null ? (100 * (b - m)) / b : null;
}
export function Card(data: Data) {
  const { code, runs, archive } = data;
  const { q, change } = useChoice();
  const back = runs.filter(
    (r) => r.kind === "backtest" && qualify(r) !== "Insufficient",
  );
  const suites = unique(back.map((r) => r.suite));
  const linkedRun = back.find((x) => String(x.id) === q.get("run"));
  const suite =
    linkedRun?.suite ??
    (suites.includes(q.get("suite") || "")
      ? q.get("suite")!
      : suites.find((x) => x.endsWith("q8")) || suites[0]);
  const h = unique(
    back.filter((r) => r.suite === suite).map((r) => String(r.horizon)),
  ).sort((a, b) => +a - +b);
  const horizon = linkedRun
    ? String(linkedRun.horizon)
    : h.includes(q.get("horizon") || "")
      ? q.get("horizon")!
      : h[0];
  const options = back.filter(
    (r) => r.suite === suite && r.horizon === +horizon,
  );
  const models = unique(options.map((r) => r.model));
  const r =
    options.find((x) => String(x.id) === q.get("run")) ||
    options.find((x) => x.model === q.get("model")) ||
    options.find((x) => x.model === "naive") ||
    options[0];
  if (!r)
    return (
      <>
        <p>
          No qualifying evaluations. At least five complete origins are
          required.
        </p>
        <Ledger {...data} />
      </>
    );
  const reset = { from: "", to: "", run: "" };
  const peers = options
    .filter((x) => comparable(x, r))
    .filter((x, i, list) => list.findIndex((y) => y.model === x.model) === i)
    .sort((a, b) => a.metrics.mae! - b.metrics.mae!);
  const naive = peers.find((p) => p.model === "naive");
  const valid = qualify(r);
  const sortKeys = ["MAE", "RMSE", "Absolute bias", "Baseline gain"];
  const order = sortKeys.find((k) => k === q.get("order")) ?? "MAE";
  function score(x: Run) {
    return order === "Absolute bias"
      ? Math.abs(x.metrics.bias ?? Infinity)
      : order === "RMSE"
        ? (x.metrics.rmse ?? Infinity)
        : order === "Baseline gain"
          ? -(gain(x, naive) ?? -Infinity)
          : (x.metrics.mae ?? Infinity);
  }
  const ordered = [...peers].sort((x, y) => score(x) - score(y));
  const best = ordered[0];
  const other = options.some((x) => !comparable(x, r));
  const dates = r.rows.map((p) => p.target);
  const from = dates.includes(q.get("from") || "") ? q.get("from")! : dates[0],
    to = dates.includes(q.get("to") || "") ? q.get("to")! : dates.at(-1)!;
  const points = r.rows.filter((p) => p.target >= from && p.target <= to);
  const abs = (p: Run["rows"][number]) => Math.abs(p.error!);
  const sorted = points.slice().sort((a, b) => abs(a) - abs(b));
  const recent = points.slice(-3);
  const context = {
    indicator: code,
    unit: unit(code),
    model: r.model,
    version: r.version,
    suite,
    horizon: r.horizon,
    run: r.id,
    policy: "retrospective_latest",
    snapshot: r.snapshot,
    base_year: archive.history.at(-1)?.base,
    eligible: r.rows.length,
    config: r.config,
  };
  const detail = (run: Run) =>
    "/report-card?indicator=" +
    code +
    "&suite=" +
    suite +
    "&model=" +
    run.model +
    "&horizon=" +
    horizon +
    "&run=" +
    run.id;
  const invalid = [
    ["suite", suite],
    ["model", r.model],
    ["horizon", horizon],
    ["run", String(r.id)],
  ].some(([k, v]) => q.has(k) && q.get(k) !== v);
  return (
    <>
      <Box title={code.toUpperCase() + " · historical level forecasts"}>
        <div className="controls">
          <Select
            label="Evaluation suite"
            options={suites}
            value={suite}
            onChange={(suite) =>
              change({ ...reset, suite, model: "", horizon: "" })
            }
          />
          <Select
            label={code === "gdp" ? "Horizon (quarters)" : "Horizon (months)"}
            options={h}
            value={horizon}
            onChange={(horizon) => change({ ...reset, horizon })}
          />
          <Select
            label="Model"
            options={models}
            value={r.model}
            onChange={(model) => change({ ...reset, model })}
          />
        </div>
        {invalid && (
          <p role="alert">
            Requested evidence is unavailable for this combination. Showing the
            compatible selection above.
          </p>
        )}
        <p>
          <b>{valid}</b> · Run #{r.id} · {unit(code)} · Expanding window,
          retrospective latest-vintage evaluation. Earlier statistical releases
          can differ. No live performance inference. The stored evaluation
          snapshot may differ from the latest release.
        </p>
        <p>
          Training begins {r.start} · final origin {r.cutoff} · targets{" "}
          {dates[0]} to {dates.at(-1)} · evaluated {r.issued}
        </p>
        <p>
          {Object.entries(r.counts)
            .map(([k, v]) => k + " " + v)
            .join(" · ")}{" "}
          · execution {fmt((100 * r.rows.length) / r.counts.attempted)}%
        </p>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {metrics.map((m) => (
            <div key={m}>
              <Link
                href={
                  "/methodology?indicator=" +
                  code +
                  "&model=" +
                  r.model +
                  "&horizon=" +
                  horizon +
                  "&metric=" +
                  m +
                  "#metrics"
                }
              >
                {m.replace("_", " ").toUpperCase()}
              </Link>
              <p className="text-lg font-semibold tabular-nums">
                {fmt(r.metrics[m])}
              </p>
            </div>
          ))}
          <div>
            MAE gain vs naive
            <p className="text-lg font-semibold">{fmt(gain(r, naive))}%</p>
          </div>
        </div>
        <p>
          Coverage is a fraction of available intervals. sMAPE is a percentage.
          MASE is unitless. Dashes indicate unavailable estimates. Positive bias
          means overprediction.
        </p>
        <details>
          <summary>Dataset and model evidence</summary>Snapshot {r.snapshot} ·
          origins {r.origins} · seed {r.seed} · {r.version} · {r.config}
          <p>{r.inputs.join(" · ")}</p>
        </details>
        <p>
          <Link href={"/forecasting/experiments/" + r.id + "?view=research"}>
            Inspect original run #{r.id}
          </Link>
        </p>
        <Links code={code} model={r.model} horizon={r.horizon} />
      </Box>
      <Box title="Actual versus predicted">
        <details>
          <summary>Errors by horizon · same model and snapshot</summary>
          <Table
            heads={["Step", "Origins", "MAE", "Bias"]}
            rows={back
              .filter(
                (x) =>
                  x.suite === r.suite &&
                  x.model === r.model &&
                  x.snapshot === r.snapshot,
              )
              .sort((a, b) => a.horizon - b.horizon)
              .map((x) => [
                x.horizon,
                x.rows.length,
                fmt(x.metrics.mae),
                fmt(x.metrics.bias),
              ])}
          />
          <p>Each horizon can cover different target periods.</p>
        </details>
        <p>
          Dates filter the plot, error analysis and row export. Summary metrics
          and comparisons retain all qualifying origins.
        </p>
        <div className="controls">
          <Select
            label="From target"
            options={dates}
            value={from}
            onChange={(from) => change({ from })}
          />
          <Select
            label="Through target"
            options={dates}
            value={to}
            onChange={(to) => change({ to })}
          />
          <button onClick={() => change({ from: "", to: "" })}>
            All targets
          </button>
        </div>
        {points.length ? (
          <>
            <Plot
              label={unit(code) + " · target periods"}
              dates={points.map((p) => p.target)}
              series={{
                Actual: points.map((p) => p.actual),
                Prediction: points.map((p) => p.prediction),
                Naive: points.map(
                  (p) =>
                    naive?.rows.find((n) => n.target === p.target)
                      ?.prediction ?? null,
                ),
                "Lower 80%": points.map((p) => p.lo80),
                "Upper 80%": points.map((p) => p.hi80),
                "Lower 95%": points.map((p) => p.lo95),
                "Upper 95%": points.map((p) => p.hi95),
              }}
            />
            <Plot
              label="Forecast minus actual"
              dates={points.map((p) => p.target)}
              series={{
                Signed: points.map((p) => p.error),
                Absolute: points.map(abs),
              }}
            />
            <p>
              Over {points.filter((p) => p.error! > 0).length} · Under{" "}
              {points.filter((p) => p.error! < 0).length} · Exact{" "}
              {points.filter((p) => p.error === 0).length}. Largest miss{" "}
              {fmt(abs(sorted.at(-1)!))} on {sorted.at(-1)!.target}. Smallest{" "}
              {fmt(abs(sorted[0]))} on {sorted[0].target}. Latest{" "}
              {recent.length} absolute errors average{" "}
              {fmt(recent.reduce((s, p) => s + abs(p), 0) / recent.length)}.
            </p>
            <Table
              heads={[
                "Origin",
                "Target",
                "Forecast",
                "Actual",
                "Signed",
                "Absolute",
                "Error %",
                "80%",
                "95%",
                "Interval method",
              ]}
              rows={points.map((p) => [
                p.origin,
                p.target,
                fmt(p.prediction),
                fmt(p.actual),
                fmt(p.error),
                fmt(abs(p)),
                fmt(ratio(p.prediction, p.actual!)),
                fmt(p.lo80) + " / " + fmt(p.hi80),
                fmt(p.lo95) + " / " + fmt(p.hi95),
                p.method,
              ])}
            />
            <button
              onClick={() =>
                download(
                  code + "-backtest-" + r.id,
                  points.map((p) => ({
                    ...context,
                    ...p,
                    absolute_error: abs(p),
                  })),
                )
              }
            >
              Download historical predictions
            </button>
          </>
        ) : (
          <p role="alert">Choose a start before the end.</p>
        )}
      </Box>
      <Box title="Common-origin comparison">
        <Select
          label="Sort comparison by"
          options={sortKeys}
          value={order}
          onChange={(order) => change({ order })}
        />
        {other && (
          <p>
            Other evaluations have different snapshots or origin sets and are
            excluded.
          </p>
        )}
        {valid === "Rankable" && best && Number.isFinite(score(best)) && (
          <p>
            Best observed {order} ·{" "}
            {ordered
              .filter((x) => score(x) === score(best))
              .map((x) => x.model)
              .join(", ")}{" "}
            · {fmt(order === "Baseline gain" ? -score(best) : score(best))}
          </p>
        )}
        {valid === "Indicative" && (
          <p>Indicative only. This sample cannot support a ranking.</p>
        )}
        <p>
          Five origins permit descriptive reporting. Ranking needs twelve
          complete matching origins. Equal scores share a rank. Differences do
          not establish statistical superiority.
        </p>
        <Table
          heads={[
            "Rank",
            "Model",
            "Origins",
            "MAE",
            "RMSE",
            "MASE",
            "Bias",
            "Gain %",
            "Evidence",
          ]}
          rows={ordered.map((x) => [
            valid === "Rankable" && Number.isFinite(score(x))
              ? ordered.findIndex((y) => score(y) === score(x)) + 1
              : "—",
            <Link key={x.id} href={detail(x)}>
              {x.model}
            </Link>,
            x.rows.length,
            ...["mae", "rmse", "mase", "bias"].map((m) => fmt(x.metrics[m])),
            fmt(gain(x, naive)),
            qualify(x),
          ])}
        />
        <button
          onClick={() =>
            download(
              code + "-benchmark-" + r.id,
              ordered.map((x) => ({
                ...context,
                run: x.id,
                model: x.model,
                version: x.version,
                config: x.config,
                ...x.metrics,
                gain_pct: gain(x, naive),
                status: qualify(x),
              })),
            )
          }
        >
          Download benchmark data
        </button>
        <Link
          href={
            "/forecasting/comparison?indicator=" +
            code +
            "&horizon=" +
            horizon +
            "&view=research"
          }
        >
          Model comparison
        </Link>
        <details>
          <summary>Excluded evaluations</summary>
          {runs
            .filter(
              (x) => x.kind === "backtest" && qualify(x) === "Insufficient",
            )
            .map((x) => (
              <p key={x.id}>
                {x.suite} · {x.model} · h{x.horizon} · {x.state} ·{" "}
                {x.counts.eligible ?? 0} eligible
              </p>
            ))}
          <p>Skipped or insufficient runs cannot enter the ranking.</p>
        </details>
      </Box>
      <Ledger {...data} />
    </>
  );
}
