import "./home.css";
import { Pulse } from "@/components/overview/pulse";
import { Pillars } from "@/components/overview/pillars";
import { currentSeries } from "@/components/overview/pulse-data";
import { Desk } from "@/components/layout/desk";
import { Discovery } from "@/components/layout/discovery";
import { readings } from "@/components/intelligence/life/data";
import { nextRelease } from "@/components/overview/releases";
import { LegacyLinks } from "@/components/overview/legacy-links";
import { discovery } from "@/components/forecasting/studio/actions";
import { indiaStamp } from "@/lib/presentation";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Tour } from "@/components/guide/tour";
import { OverviewFinal } from "@/components/overview/overview-final";
import { getGdp, getHeadlines } from "@/lib/api";
import { OVERVIEW_TOUR } from "@/lib/guide";
import { pathFor, VIEW_KEYS, type ViewKey } from "@/lib/indicator-view";
import { loadBundles } from "@/lib/overview-data";

async function ReadingList() {
  await connection();
  const series = await readings(true);
  const data = series.map((s) => {
    const history = s.history
      .slice()
      .sort((a, b) => a.period.localeCompare(b.period))
      .slice(-12);
    return {
      ...s,
      history,
      revisions: s.revisions.filter((x) =>
        history.some((y) => y.period === x.period),
      ),
    };
  });
  return <Desk data={data} />;
}

type Search = Promise<Record<string, string | string[] | undefined>>;

async function loadCurrent(searchParams: Search) {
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
  const history = new URLSearchParams();
  for (const k of ["chg", "chgs", "chgm", "range", "from", "to"]) {
    const value = sp[k];
    if (typeof value === "string") history.set(k, value);
  }
  if (history.size) redirect("/intelligence/history?" + history);
  const [bundles, gdp] = await Promise.all([loadBundles("current"), getGdp()]);
  return currentSeries(bundles, gdp);
}

type Current = { data: ReturnType<typeof loadCurrent> };
async function Chart({ data }: Current) {
  return <Pulse series={await data} />;
}
async function Cards({ data }: Current) {
  return <Pillars series={await data} />;
}

async function Challenge() {
  await connection();
  const initial = await discovery().catch(() => null);
  return <Discovery initial={initial} />;
}

async function Calendar() {
  await connection();
  const today = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Asia/Kolkata",
  });
  const next = nextRelease(await getHeadlines(), today);
  return (
    <div id="calendar" className="release-strip">
      {next?.next_release && (
        <span>
          Next scheduled update ·{" "}
          <Link
            href={`/status?indicator=${next.indicator.toLowerCase()}#archive`}
          >
            {next.indicator} · {indiaStamp(next.next_release)}
          </Link>
        </span>
      )}
      <Link href="/status">View all releases →</Link>
    </div>
  );
}

function Sources() {
  return (
    <div id="sources" className="verify" data-tour="sources">
      <p>
        Official statistics from the National Statistics Office at{" "}
        <a href="https://www.mospi.gov.in/">MoSPI</a> and the{" "}
        <a href="https://eaindustry.nic.in/">Office of the Economic Adviser</a>.{" "}
        ArthaSense calculates wholesale inflation from published index values.
      </p>
      <Link href="/status#archive">Sources, revisions and downloads ↗</Link>
    </div>
  );
}

export default function OverviewPage({
  searchParams,
}: {
  searchParams: Search;
}) {
  const data = loadCurrent(searchParams);
  return (
    <div className="home">
      <LegacyLinks />
      <Tour steps={OVERVIEW_TOUR} />
      <OverviewFinal>
        <Chart data={data} />
      </OverviewFinal>
      <Suspense fallback={<div className="pending-cards" aria-busy="true" />}>
        <Cards data={data} />
      </Suspense>
      <section id="today" className="morning">
        <Suspense
          fallback={<article role="status">Loading today’s question…</article>}
        >
          <Challenge />
        </Suspense>
        <Suspense fallback={null}>
          <ReadingList />
        </Suspense>
      </section>
      <Suspense fallback={null}>
        <Calendar />
      </Suspense>
      <Sources />
    </div>
  );
}
