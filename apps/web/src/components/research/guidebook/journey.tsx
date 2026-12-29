"use client";
import { useState } from "react";
import { fmt, qualify, type Data } from "../math";
import { period } from "@/components/intelligence/life/math";
import { library } from "./models";
export const stages = [
  "Official sources",
  "Collection",
  "Quality checks",
  "Data archive",
  "Features",
  "Models",
  "Backtesting",
  "Prediction",
  "Delivery",
];
const titles = [
  "Where do the numbers come from?",
  "One release at a time",
  "Can these readings be combined?",
  "Keep the history behind a number",
  "What could the model see?",
  "Different ways to estimate a level",
  "Stop the clock and check",
  "An estimate for a later period",
  "From stored results to your screen",
];
export function Steps({
  list,
  i,
  set,
  title,
}: {
  list: string[];
  i: number;
  set: (n: number) => void;
  title: string;
}) {
  return (
    <nav aria-label={title} className="tracklist">
      {list.map((t, k) => (
        <button
          key={t}
          aria-current={k === i ? "step" : undefined}
          onClick={() => set(k)}
          onKeyDown={(e) => {
            if (
              [
                "ArrowLeft",
                "ArrowRight",
                "ArrowDown",
                "ArrowUp",
                "Home",
                "End",
              ].includes(e.key)
            ) {
              e.preventDefault();
              const n =
                e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? list.length - 1
                    : (k +
                        (["ArrowRight", "ArrowDown"].includes(e.key)
                          ? 1
                          : list.length - 1)) %
                      list.length;
              set(n);
              e.currentTarget.parentElement
                ?.querySelectorAll("button")
                [n].focus();
            }
          }}
        >
          <span>{String(k + 1).padStart(2, "0")}</span>
          {t}
        </button>
      ))}
    </nav>
  );
}
export function Journey({ code, archive, runs }: Data) {
  const [i, set] = useState(0);
  const h = archive.history,
    last = h.at(-1)!,
    prev = h.at(-2),
    r =
      runs.find(
        (x) => x.model === "xgboost" && qualify(x) !== "Insufficient",
      ) ?? runs.find((x) => qualify(x) !== "Insufficient");
  const name = code.toUpperCase(),
    label = period(code, last.period),
    model = r && library[r.model];
  const readings = [
    [
      name +
        " tracks " +
        {
          cpi: "the cost of a household basket",
          wpi: "wholesale goods prices",
          iip: "industrial output",
          gdp: "inflation-adjusted domestic output",
        }[code] +
        ". " +
        (code === "wpi"
          ? "The Office of the Economic Adviser publishes WPI."
          : "MoSPI publishes this series.") +
        " The archive uses MoSPI’s data API.",
      label + " · " + fmt(last.value) + " " + last.unit,
      "Frequency · " +
        last.frequency +
        ". The reference period is different from its publication date. Series " +
        last.series,
    ],
    [
      "An import captures the release and when it was retrieved. A missing release cannot supply a reading.",
      "Retrieved " + last.retrieved.slice(0, 10),
      "The ingestion pipeline reads structured API responses, validates records and retains release references. This display reads the local archive and does not trigger a download. " +
        last.release,
    ],
    [
      "Dates, units and base years must agree before we compare levels. Revisions are kept separately.",
      "Base " + last.base + " · " + last.kind,
      "The history contract validates finite positive levels, increasing unique dates, source and expected frequency. Older linked WPI and IIP levels use published divisors. CPI includes the official back series. Missing periods remain missing.",
    ],
    [
      "PostgreSQL keeps the observation period separate from the date a release became public.",
      h.length +
        " periods · " +
        archive.revisions.length +
        " stored revision entries",
      "Series identify observations. Release keys support provenance. Forecast runs retain input release references and a dataset fingerprint. Current history digest " +
        archive.snapshot,
    ],
    [
      "Some models look at changes between earlier observations. Calendar position can be known in advance.",
      prev
        ? "Last two stored levels · " +
          fmt(prev.value) +
          " → " +
          fmt(last.value)
        : "No pair available",
      "V4 tree models use lagged changes, the mean and standard deviation of three recent changes and seasonal sine and cosine terms. Each training window is built independently. The two levels shown illustrate inputs, not a saved feature vector.",
    ],
    [
      model?.[1] ??
        "A statistical or machine learning method estimates a later level.",
      model ? model[0] + " · historical run #" + r!.id : "No eligible example",
      model
        ? model[2] + " " + r!.config
        : "Completed runs carry configuration and version information.",
    ],
    [
      "Use only earlier periods to estimate a later one. Repeat at multiple dates and compare each estimate with the recorded outcome.",
      r
        ? r.rows.length + " origins · mean absolute error " + fmt(r.metrics.mae)
        : "No complete evaluation",
      "The expanding-window test uses revised history. It cannot reproduce every earlier release. Five complete origins support indicative evidence. Matched ranking needs at least twelve.",
    ],
    [
      "A run saves a point estimate. A range appears only where the method supports it.",
      r
        ? "Historical target " +
          period(code, r.rows[0].target) +
          " · " +
          fmt(r.rows[0].prediction)
        : "Estimate unavailable",
      r
        ? "Simulated origin " +
          r.rows[0].origin +
          " · step " +
          r.horizon +
          " · interval method " +
          (r.rows[0].method ?? "unavailable") +
          ". Issued predictions are tracked separately."
        : "No stored example.",
    ],
    [
      "The website reads saved evidence. Opening a chart does not train a model.",
      name + " · " + last.unit,
      "FastAPI serves validated history and run records to Next.js. React renders the selected points. Tables and CSV read the same records before display rounding.",
    ],
  ];
  return (
    <div className="duo">
      <Steps list={stages} i={i} set={set} title="Data journey" />
      <div className="folio night">
        <div className="tagline">
          {name} · Stage {i + 1} of 9
        </div>
        <h2>{titles[i]}</h2>
        <svg className="rail" viewBox="0 0 540 54" aria-hidden="true">
          <path stroke="#69918c" d="M18 27H522" />
          <path
            stroke="#ffcc90"
            strokeWidth="3"
            d={"M18 27H" + (18 + 63 * i)}
          />
          {stages.map((k, j) => (
            <circle
              key={k}
              cx={18 + 63 * j}
              cy={27}
              r={i === j ? 12 : 5}
              fill={i === j ? "#ffca83" : j < i ? "#79dccf" : "#9ebcb8"}
            />
          ))}
        </svg>
        <p>{readings[i][0]}</p>
        <div className="datum">{readings[i][1]}</div>
        <details key={i}>
          <summary>Technical view</summary>
          <p>{readings[i][2]}</p>
          <a href={last.source}>Source for latest reading ↗</a>
        </details>
        <div className="row">
          <button disabled={!i} onClick={() => set(i - 1)}>
            Previous stage
          </button>
          <button onClick={() => set((i + 1) % 9)}>
            {i === 8 ? "Start again" : "Next stage"}
          </button>
          <a href={"/report-card?indicator=" + code + "&panel=trace"}>
            Follow a prediction →
          </a>
        </div>
      </div>
    </div>
  );
}
