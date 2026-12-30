import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import {
  getForecastSeries,
  getHeadlines,
  getLatestForecast,
  getComparison,
} from "@/lib/api";
import { trainingLine } from "@/lib/forecasting";
import { monthNumber } from "@/lib/indicator";
import { indiaStamp } from "@/lib/presentation";
import { period } from "@/components/overview/pulse-data";
import { preview } from "@/components/overview/preview-data";
import { Experience } from "./experience";
import { level, fmt, type Story } from "./economics";

async function Release({ story }: { story: Story }) {
  const h = (await getHeadlines()).find(
    (r) =>
      r.indicator.toLowerCase() === story.id &&
      r.base_year === story.base &&
      monthNumber(r.period) === story.rows.at(-1)?.n,
  );
  const today = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Asia/Kolkata",
  });
  return (
    <small>
      {h?.classification}{" "}
      {h?.published_at
        ? "· Published " + indiaStamp(h.published_at)
        : "Publication date unavailable"}{" "}
      ·{" "}
      {h?.next_release
        ? (today > h.next_release ? "Scheduled date passed · " : "Expected ") +
          indiaStamp(h.next_release)
        : "Next date unconfirmed"}{" "}
      ·{" "}
      <Link href={"/status?indicator=" + story.id + "#archive"}>
        Calendar &amp; revisions {h ? "(" + h.revised_periods + ")" : ""}
      </Link>
    </small>
  );
}
async function Forecast({ story }: { story: Story }) {
  const id = story.id,
    h = id === "gdp" ? 4 : 6,
    model = id === "gdp" ? "drift" : "xgboost";
  const [f, c, meta] = await Promise.all([
    getLatestForecast(id, model, h),
    getComparison(id, h),
    getForecastSeries(),
  ]);
  const p =
    f.ok && f.data.run?.model === model && f.data.run.horizon === h
      ? preview(id, f.data, c.ok ? c.data : null)
      : null;
  const target = p?.origin === story.rows.at(-1)?.n ? p?.rows.at(-1) : null;
  const training = meta.ok
    ? meta.data.find((m) => m.indicator === id)?.training_history
    : null;
  return (
    <>
      <div className="eyebrow">Research forecast · uncertain</div>
      <h2>What might happen next?</h2>
      {target && p ? (
        <p>
          {model.toUpperCase()} estimates {level(id, target.v)} for{" "}
          {period(id, target.n)}.{" "}
          {target.band
            ? "80% interval " +
              target.band.map((v) => level(id, v)).join(" – ") +
              "."
            : "Interval unavailable."}{" "}
          {p.evidence
            ? "Across " +
              p.evidence.n +
              " historical tests, the average absolute error was " +
              (id === "gdp" ? "₹" : "") +
              fmt(p.evidence.mae, id === "gdp" ? " crore" : " points") +
              "."
            : "Accuracy unverified."}
        </p>
      ) : (
        <p>No matching stored forecast.</p>
      )}
      <small>
        {id === "gdp" ? "Limited GDP evidence. No model ranking. " : ""}Past
        performance cannot guarantee future accuracy.
      </small>
      {training && (
        <details>
          <summary>Research history and linking</summary>
          {trainingLine(training)} The chart starts with the current series.
        </details>
      )}
      <Link
        href={
          "/forecasting/" +
          id +
          "?view=research&model=" +
          model +
          "&horizon=" +
          h
        }
      >
        Explore forecasts ↗
      </Link>
      {" · "}
      <Link href="/methodology">Methodology</Link>
    </>
  );
}
export function PageContent({
  story,
  children,
}: {
  story: Story;
  children: ReactNode;
}) {
  return (
    <Experience
      story={story}
      release={
        <Suspense fallback={<small>Checking publication…</small>}>
          <Release story={story} />
        </Suspense>
      }
      forecast={
        <Suspense fallback={<p>Checking forecasts…</p>}>
          <Forecast story={story} />
        </Suspense>
      }
    >
      {children}
    </Experience>
  );
}
