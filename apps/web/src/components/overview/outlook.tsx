"use client";
import Link from "next/link";
import { useState } from "react";
import { displayName, indiaStamp } from "@/lib/presentation";
import { num, period, step, trend, type Series, type Dot } from "./pulse-data";
import type { Preview } from "./preview-data";
import { Switch } from "./pulse";
import type { ViewKey } from "@/lib/indicator-view";

function Trace({ past, f }: { past: Dot[]; f: Preview }) {
  const origin = past.at(-1)!;
  const end = f.rows.at(-1)!;
  const values = [
    ...past.map((p) => p.v),
    ...f.rows.flatMap((p) => [p.v, ...(p.band ?? [])]),
  ];
  const lo = Math.min(...values),
    hi = Math.max(...values);
  const x = (n: number) => 8 + (484 * (n - past[0].n)) / (end.n - past[0].n);
  const y = (v: number) => 148 - (132 * (v - lo)) / (hi - lo || 1);
  const path = (rows: Dot[]) => trend(rows, step(f.key), x, (p) => y(p.v));
  const band = f.rows.every((p) => p.band);
  return (
    <figure>
      <figcaption>
        Observed ━　 Forecast ┄ {band && "　80% interval ▧"}
        <br />
        {f.key === "gdp" ? "₹ crore" : "Index points"} · {num(lo)} to {num(hi)}
      </figcaption>
      <svg
        viewBox="0 0 500 160"
        role="img"
        aria-label="Observed levels to the vertical origin marker, followed by dashed estimates. Exact periods and units in the table."
      >
        {band && (
          <polygon
            fill="var(--band-80)"
            points={[
              ...f.rows.map((p) => x(p.n) + "," + y(p.band![0])),
              ...f.rows
                .slice()
                .reverse()
                .map((p) => x(p.n) + "," + y(p.band![1])),
            ].join(" ")}
          />
        )}
        <path
          d={path(past)}
          fill="none"
          stroke="var(--observation)"
          strokeWidth="2.6"
        />
        <path
          stroke="var(--ink-muted)"
          strokeDasharray="3 4"
          d={"M" + x(origin.n) + " 0V160"}
        />
        <path
          d={path([origin, ...f.rows])}
          fill="none"
          stroke="var(--prediction)"
          strokeWidth="2.6"
          strokeDasharray="6 4"
        />
        <circle cx={x(end.n)} cy={y(end.v)} r="4" fill="var(--prediction)" />
      </svg>
      <div className="ticks">
        <span>{period(f.key, past[0].n)}</span>
        <span>Origin · {period(f.key, origin.n)}</span>
        <span>{period(f.key, end.n)}</span>
      </div>
      <details>
        <summary>Levels and uncertainty</summary>
        <table>
          <thead>
            <tr>
              <th>Period</th>
              <th>Level</th>
              <th>80% interval</th>
            </tr>
          </thead>
          <tbody>
            {past.map((p) => (
              <tr key={p.n}>
                <td>{period(f.key, p.n)}</td>
                <td>{num(p.v)}</td>
                <td>Observed</td>
              </tr>
            ))}
            {f.rows.map((p) => (
              <tr key={p.n}>
                <td>{period(f.key, p.n)}</td>
                <td>{num(p.v)}</td>
                <td>
                  {p.band?.map((v) => num(v)).join(" – ") ?? "Unavailable"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

export function Outlook({
  items,
}: {
  items: {
    key: ViewKey;
    past: Dot[];
    f: Preview | null;
    base: Series["base"];
  }[];
}) {
  const [key, select] = useState<ViewKey>("cpi");
  const current = items.find((x) => x.key === key);
  const f = current?.f;
  const past = current?.past ?? [];
  const origin = past.at(-1);
  const end = f?.rows.at(-1);
  const e = f?.evidence;
  const errorChange =
    e?.rankable && e.naive != null && e.naive > 0
      ? (100 * (e.mae - e.naive)) / e.naive
      : null;
  const unit = key === "gdp" ? "₹ crore" : "index points";
  const query = f ? "model=" + f.model + "&horizon=" + f.rows.length : "";
  return (
    <section className="home-block outlook" id="outlook" data-tour="outlook">
      <div className="title-row">
        <h2>Looking ahead</h2>
        <Switch
          keys={items.map((i) => i.key)}
          label="Forecast indicator"
          value={key}
          select={select}
        />
      </div>
      {f && end && origin && f.origin === origin.n ? (
        <div className="duo">
          <div>
            <div className="kicker">
              {displayName(f.model)} · {f.rows.length}{" "}
              {key === "gdp" ? "quarters" : "months"} ahead
            </div>
            <strong className="result">
              {num(end.v)} <small>{unit}</small>
            </strong>
            <p>
              Estimate for {period(key, end.n)} · base {current.base}. Last
              observed {num(origin.v)} in {period(key, origin.n)}.
            </p>
            <p>
              {end.band
                ? "80% prediction interval " +
                  end.band.map((v) => num(v)).join(" – ") +
                  "."
                : "Prediction interval unavailable."}{" "}
              Outcomes may fall outside this range.
            </p>
            {e ? (
              <p>
                Rolling-origin test · {e.n} origins ({indiaStamp(e.start)} –{" "}
                {indiaStamp(e.end)}). Mean absolute error {num(e.mae)} {unit}.
                {e.naive != null && " Naive baseline " + num(e.naive) + "."}{" "}
                {errorChange != null && Math.abs(errorChange) >= 0.01
                  ? num(Math.abs(errorChange)) +
                    "% " +
                    (errorChange > 0 ? "higher" : "lower") +
                    " historical error than naive."
                  : null}{" "}
                {!e.rankable && "Limited evidence · no ranking."}
              </p>
            ) : (
              <p>No matching evaluation. Accuracy is unverified.</p>
            )}
            <small>
              Stored run #{f.run}. Illustrative model selection, not a ranking.
              Retrospective tests do not guarantee future accuracy.
            </small>
          </div>
          <Trace past={past} f={f} />
        </div>
      ) : (
        <p role="status">
          No matching stored preview for the latest observation. Check the
          explorer for other runs.
        </p>
      )}
      <nav>
        <Link href={"/forecasting/" + key + "?view=research&" + query}>
          Forecast Explorer ↗
        </Link>
        <Link
          href={
            "/forecasting/comparison?indicator=" +
            key +
            "&view=research" +
            (f ? "&horizon=" + f.rows.length : "")
          }
        >
          Model comparison
        </Link>
        <Link
          href={
            "/report-card?indicator=" +
            key +
            (e ? "&" + query + "&run=" + e.run : "")
          }
        >
          Report Card
        </Link>
        <Link
          href={
            "/methodology?indicator=" + key + (f ? "&model=" + f.model : "")
          }
        >
          Methodology
        </Link>
      </nav>
    </section>
  );
}
