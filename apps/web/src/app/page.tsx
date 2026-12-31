import "./home.css";
import { PulseIntro } from "@/components/overview/pulse-intro";
import { Desk } from "@/components/layout/desk";
import { Discovery } from "@/components/layout/discovery";
import { readings } from "@/components/intelligence/life/data";
import { nextRelease } from "@/components/overview/releases";
import { LegacyLinks } from "@/components/overview/legacy-links";
import { discovery } from "@/components/forecasting/studio/actions";
import { indiaStamp } from "@/lib/presentation";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Tour } from "@/components/guide/tour";
import { OverviewFinal } from "@/components/overview/overview-final";
import { getGdp, getHeadlines } from "@/lib/api";
import { OVERVIEW_TOUR } from "@/lib/guide";
import { pathFor, VIEW_KEYS, type ViewKey } from "@/lib/indicator-view";
import { loadBundles } from "@/lib/overview-data";

async function ReadingList() {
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
  const history = new URLSearchParams();
  for (const k of ["chg", "chgs", "chgm", "range", "from", "to"]) {
    const value = sp[k];
    if (typeof value === "string") history.set(k, value);
  }
  if (history.size) redirect("/intelligence/history?" + history);
  const data = Promise.all([loadBundles("current"), getGdp()]);
  return (
    <>
      <Suspense fallback={<HomeLoading />}>
        <History data={data} />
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

async function Challenge() {
  const initial = await discovery().catch(() => null);
  return <Discovery initial={initial} />;
}

async function Calendar() {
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
        <Link href="/intelligence">Explore the economy →</Link>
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
      <LegacyLinks />
      <Tour steps={OVERVIEW_TOUR} />
      <Suspense fallback={<HomeLoading />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
