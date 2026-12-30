import "./home.css";
import { PulseIntro } from "@/components/overview/pulse-intro";
import { Desk } from "@/components/layout/desk";
import { Discovery } from "@/components/layout/discovery";
import { readings } from "@/components/intelligence/life/data";
async function ReadingList() {
  const series = await readings(true);
  return (
    <Desk
      data={series.map((s) => ({
        ...s,
        history: s.history.slice(-12),
        revisions: s.revisions.filter((x) =>
          s.history.slice(-12).some((y) => y.period === x.period),
        ),
      }))}
    />
  );
}
import { Buy } from "@/components/overview/buy";
import { Outlook } from "@/components/overview/outlook";
import { preview } from "@/components/overview/preview-data";
import {
  currentSeries,
  period,
  points,
} from "@/components/overview/pulse-data";
import { indiaStamp } from "@/lib/presentation";
import { monthNumber } from "@/lib/indicator";
import { VIEW_NAME } from "@/lib/indicator-view";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Tour } from "@/components/guide/tour";
import { OverviewFinal } from "@/components/overview/overview-final";
import {
  getGdp,
  getHeadlines,
  getLatestForecast,
  getComparison,
} from "@/lib/api";
import { OVERVIEW_TOUR } from "@/lib/guide";
import { pathFor, VIEW_KEYS, type ViewKey } from "@/lib/indicator-view";
import { loadBundles } from "@/lib/overview-data";

type Search = Promise<Record<string, string | string[] | undefined>>;

async function Body({ searchParams }: { searchParams: Search }) {
  // Old Overview V3 links (?open=cpi&base=…) open the matching Indicators view instead of an expanded chart.
  const sp = await searchParams;
  const open = typeof sp.open === "string" ? sp.open : null;
  if (open && (VIEW_KEYS as readonly string[]).includes(open)) {
    const carry = new URLSearchParams();
    for (const k of ["base", "range", "from", "to"])
      if (typeof sp[k] === "string") carry.set(k, sp[k] as string);
    const q = carry.toString();
    redirect(`${pathFor(open as ViewKey)}${q ? `?${q}` : ""}`);
  }
  const data = Promise.all([loadBundles(), getGdp()]);
  return (
    <>
      <Suspense fallback={<HomeLoading />}>
        <History data={data} />
      </Suspense>
      <section id="today" className="morning">
        <Discovery />
        <Suspense
          fallback={<article role="status">Checking public readings…</article>}
        >
          <ReadingList />
        </Suspense>
      </section>
      <Suspense
        fallback={
          <div className="home-block min-h-96" role="status">
            Loading stored forecasts…
          </div>
        }
      >
        <Forecasts data={data} />
      </Suspense>
      <Buy />
      <Suspense
        fallback={
          <div className="home-block min-h-64" role="status">
            Checking publication dates…
          </div>
        }
      >
        <Calendar />
      </Suspense>
      <Sources />
    </>
  );
}

type Data = Promise<
  [Awaited<ReturnType<typeof loadBundles>>, Awaited<ReturnType<typeof getGdp>>]
>;
async function History({ data }: { data: Data }) {
  const [bundles, gdp] = await data;
  return <OverviewFinal bundles={bundles} gdp={gdp} />;
}

async function Forecasts({ data }: { data: Data }) {
  const requests = VIEW_KEYS.map(async (key) => {
    const model = key === "gdp" ? "drift" : "xgboost";
    const h = key === "gdp" ? 4 : 6;
    try {
      const [f, c] = await Promise.all([
        getLatestForecast(key, model, h),
        getComparison(key, h),
      ]);
      return f.ok && f.data.run?.model === model && f.data.run.horizon === h
        ? preview(key, f.data, c.ok ? c.data : null)
        : null;
    } catch {
      return null;
    }
  });
  const [[bundles, gdp], previews] = await Promise.all([
    data,
    Promise.all(requests),
  ]);
  const items = currentSeries(bundles, gdp).map((s) => ({
    key: s.key,
    base: s.base,
    past: points(s, true).slice(-12),
    f: previews.find((f) => f?.key === s.key) ?? null,
  }));
  return <Outlook items={items} />;
}

async function Calendar() {
  const rows = await getHeadlines();
  const today = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Asia/Kolkata",
  });
  return (
    <section data-tour="calendar" id="calendar" className="home-block">
      <div className="title-row">
        <h2>Economic calendar</h2>
        <Link href="/status">View all releases ↗</Link>
      </div>
      <p>Cached observations · scheduled dates do not confirm publication.</p>
      <ol>
        {rows
          .sort((a, b) =>
            (a.next_release ?? "z").localeCompare(b.next_release ?? "z"),
          )
          .map((r) => {
            const k = r.indicator.toLowerCase() as ViewKey;
            return (
              <li key={k}>
                <div className="kicker">
                  {r.next_release
                    ? indiaStamp(r.next_release)
                    : "Schedule unavailable"}
                </div>
                <small>
                  {!r.next_release
                    ? "No verified date"
                    : today === r.next_release
                      ? "Scheduled today"
                      : today > r.next_release
                        ? "Date passed · check source"
                        : "Next scheduled release"}
                </small>
                <h3>
                  <Link href={"/status?indicator=" + k + "#archive"}>
                    {r.indicator} ↗
                  </Link>
                </h3>
                <p>
                  {VIEW_NAME[k].full} · {period(k, monthNumber(r.period))}
                </p>
                <small>
                  {r.indicator === "WPI" ? "OEA via MoSPI" : "MoSPI · NSO"} ·{" "}
                  {r.classification ?? "Classification unverified"}
                </small>
                <small>
                  {r.published_at
                    ? "Published " + indiaStamp(r.published_at)
                    : "Publication date unverified"}
                </small>
                {r.check_status === "failed" && (
                  <small>Last update failed</small>
                )}
              </li>
            );
          })}
      </ol>
      {!rows.length && (
        <p role="status">
          Release schedule unavailable. Check Data &amp; releases for updates.
        </p>
      )}
    </section>
  );
}

function Sources() {
  return (
    <section className="home-block verify" id="sources">
      <div>
        <h2>Data you can verify</h2>
        <p>
          Official statistics come from the National Statistics Office at the{" "}
          <a href="https://www.mospi.gov.in/">
            Ministry of Statistics and Programme Implementation
          </a>{" "}
          and the{" "}
          <a href="https://eaindustry.nic.in/">
            Office of the Economic Adviser
          </a>
          .
        </p>
        <p>
          The main charts use current bases. Linked research histories can span
          earlier bases. Review revisions, release dates and methods before
          interpreting a forecast.
        </p>
      </div>
      <nav>
        <Link href="/methodology">Explore methodology</Link>
        <Link href="/status#archive">View data sources</Link>
        <Link href="/status">Inspect release history</Link>
        <Link href="/report-card">Review forecast performance</Link>
      </nav>
    </section>
  );
}

function HomeLoading() {
  return (
    <div className="pulse-hero pending-pulse" aria-busy="true">
      <div className="lead">
        <PulseIntro />
        <div className="narrative" role="status">
          Loading India’s Economic Pulse…
        </div>
      </div>
      <div className="hero-actions">
        <Link href="/intelligence">Explore the economic story →</Link>
      </div>
      <div className="instrument" aria-hidden="true">
        <span>Checking official readings…</span>
      </div>
    </div>
  );
}
export default function OverviewPage({
  searchParams,
}: {
  searchParams: Search;
}) {
  return (
    <div className="home">
      <Tour steps={OVERVIEW_TOUR} />
      <Suspense fallback={<HomeLoading />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
