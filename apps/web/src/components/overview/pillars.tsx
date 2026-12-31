import Link from "next/link";
import { pathFor, VIEW_NAME, VIEW_COLOR } from "@/lib/indicator-view";
import {
  meanings,
  compareRate,
  describeChange,
  readingDate,
  subjects,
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
              row = s.rows.at(-1),
              last = row?.rate == null ? undefined : { n: row.n, v: row.rate };
            const c = last ? compareRate(s, last.n) : null;
            return (
              <article key={k}>
                <Link
                  data-testid={"card-" + k}
                  prefetch={false}
                  href={"/intelligence?indicator=" + k}
                  style={{ color: VIEW_COLOR[k] }}
                >
                  <span className="pillar-name">{subjects[k]}</span>
                  <span className="sr-only">{VIEW_NAME[k].full}</span>
                  {last ? (
                    <>
                      <strong>{pct(last.v)}</strong>
                      <small>{readingDate(k, last.n)}</small>
                      {c && (
                        <small>
                          Previous · {readingDate(k, row!.n - step(k))} ·{" "}
                          {pct(c.previous)}
                        </small>
                      )}
                      <span className="movement">{describeChange(k, c)}</span>
                      <Mini s={s} />
                      {s.delayed && (
                        <small>
                          Latest release check incomplete · data may be stale
                        </small>
                      )}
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
                  <span className="card-link">
                    Explore the {k.toUpperCase()} story →
                  </span>
                </Link>
                <details>
                  <summary>How to read {k.toUpperCase()}</summary>
                  <p>{meanings[k]} compares the same period a year apart.</p>
                  {s.evidence && (
                    <p>
                      {s.source} · Base {s.base} · {s.evidence.value}{" "}
                      {s.evidence.unit} ·{" "}
                      {s.evidence.classification ?? "Status unknown"} ·{" "}
                      {s.evidence.published?.slice(0, 10) ??
                        "Publication date unavailable"}{" "}
                      · {s.evidence.method} headline · Calculated{" "}
                      {s.evidence.calculated == null
                        ? "unavailable"
                        : s.evidence.calculated + "%"}{" "}
                      · {s.evidence.release} ·{" "}
                      <a href={s.evidence.source}>Original release ↗</a>
                    </p>
                  )}
                  <Link href={pathFor(k)}>
                    Detailed {k.toUpperCase()} data ↗
                  </Link>{" "}
                  · <Link href={"/forecasting/" + k}>Forecasts ↗</Link>
                </details>
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}
