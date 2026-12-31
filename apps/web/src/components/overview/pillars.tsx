import Link from "next/link";
import { pathFor, VIEW_NAME, VIEW_COLOR } from "@/lib/indicator-view";
import {
  compareRate,
  delta,
  describeChange,
  readingDate,
  subjects,
  num,
  observation,
  pct,
  points,
  step,
  trend,
  type Series,
} from "./pulse-data";

function Mini({ s }: { s: Series }) {
  const data = points(s, false).slice(-18);
  if (data.length < 2) return null;
  const vals = data.map((d) => d.v),
    min = Math.min(...vals),
    max = Math.max(...vals);
  const x = (n: number) =>
    3 + (208 * (n - data[0].n)) / (data.at(-1)!.n - data[0].n);
  const y = (v: number) => 44 - (38 * (v - min)) / (max - min || 1);
  return (
    <svg viewBox="0 0 215 50" className="mini" aria-hidden="true">
      <path
        d={trend(data, step(s.key), x, (d) => y(d.v))}
        stroke="currentColor"
        fill="none"
        strokeWidth="2"
      />
      <circle cx={211} cy={y(data.at(-1)!.v)} r="3" fill="currentColor" />
    </svg>
  );
}
export function Pillars({ series }: { series: Series[] }) {
  return (
    <>
      <section id="indicators" data-tour="cards" className="home-block">
        <div className="title-row">
          <h2>How is India doing?</h2>
          <span>Each percentage shows the change from a year earlier.</span>
        </div>
        <div className="pillars">
          {series.map((s) => {
            const k = s.key,
              last = points(s, false).at(-1);
            const c = last ? compareRate(s, last.n) : null;
            return (
              <article key={k}>
                <Link
                  data-testid={"card-" + k}
                  prefetch={false}
                  href={pathFor(k)}
                  style={{ color: VIEW_COLOR[k] }}
                >
                  <span className="pillar-name">{subjects[k]}</span>
                  <span className="sr-only">{VIEW_NAME[k].full}</span>
                  {last ? (
                    <>
                      <strong>{pct(last.v)}</strong>
                      <small>{readingDate(k, last.n)}</small>
                      <span className="movement">{describeChange(k, c)}</span>
                      <Mini s={s} />
                      {s.calculated && <small>Calculated by ArthaSense</small>}
                    </>
                  ) : (
                    <span
                      data-testid={k === "gdp" ? "gdp-unavailable" : undefined}
                    >
                      {s.failed
                        ? "Data could not be loaded."
                        : "Annual change is not available yet."}
                    </span>
                  )}
                  <span className="card-link">Explore {k.toUpperCase()} →</span>
                </Link>
              </article>
            );
          })}
        </div>
      </section>
      <section className="home-block" id="insights" data-tour="insight">
        <div className="title-row">
          <h2>What changed?</h2>
          <Link href="/intelligence">Read economic intelligence ↗</Link>
        </div>
        <div className="stories">
          {series.map((s) => {
            const point = points(s, false).at(-1);
            if (!point) return null;
            const c = compareRate(s, point.n);
            return (
              <article key={s.key}>
                <div className="kicker">{VIEW_NAME[s.key].full}</div>
                <p>{observation(s, point.n)}</p>
                <details>
                  <summary>View evidence</summary>
                  <p>
                    {s.source} · {s.base} base.{" "}
                    {s.calculated
                      ? "Calculated from the current index divided by the same month a year earlier, minus one, times 100."
                      : "Published year-on-year rate."}
                  </p>
                  <p>
                    {c
                      ? num(c.now) +
                        "% − " +
                        num(c.previous) +
                        "% = " +
                        delta(c.change) +
                        " (percentage points, before rounding)."
                      : "No consecutive comparison available."}{" "}
                    Earlier releases can be revised. These movements do not
                    establish a cause.
                  </p>
                  <Link prefetch={false} href={pathFor(s.key)}>
                    Inspect {s.key.toUpperCase()} data ↗
                  </Link>
                </details>
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}
