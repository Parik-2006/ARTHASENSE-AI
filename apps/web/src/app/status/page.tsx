import {HealthList} from "@/components/indicators/learn/release";
import { Retry } from "@/components/layout/retry";
import { LoadingPanel } from "@/components/ui/loading";
import { Archive } from "@/components/research/archive";
import { Research, type Params } from "@/components/research/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Panel, StatusPill } from "@/components/ui/primitives";
import { apiConfigProblem, getApiHealth, getHeadlines } from "@/lib/api";
import { apiTone, dbTone } from "@/lib/health";

export const metadata: Metadata = { title: "Where our numbers come from" };

async function ServiceStatus() {
  const result = await getApiHealth();
  return (
    <dl className="divide-y divide-rule text-sm">
      <div className="flex items-center justify-between py-3">
        <dt>Web (Next.js)</dt>
        <dd>
          <StatusPill tone="ok">Serving</StatusPill>
        </dd>
      </div>
      <div className="flex items-center justify-between gap-4 py-3">
        <dt>API (FastAPI)</dt>
        <dd className="text-right">
          <StatusPill tone={apiTone(result)}>
            {result.reachable ? result.health.status : "Unreachable"}
          </StatusPill>
          {!result.reachable && (
            <p className="figure mt-1 text-xs text-ink-muted">Retry shortly.</p>
          )}
        </dd>
      </div>
      <div className="flex items-center justify-between gap-4 py-3">
        <dt>Database (PostgreSQL)</dt>
        <dd className="text-right">
          <StatusPill tone={dbTone(result)}>
            {result.reachable
              ? result.health.database.status.replace("_", " ")
              : "Unknown (API unreachable)"}
          </StatusPill>
        </dd>
      </div>
    </dl>
  );
}

const indiaDate = (value: string | null) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Unverified";

async function EconomicReleases() {
  const rows = await getHeadlines();
  const today = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Asia/Kolkata",
  });
  if (!rows.length) return <p>Verified release metadata unavailable.</p>;
  return (
    <ul className="release-grid">
      {rows.map((r) => (
        <li key={r.indicator}>
          <h2 className="font-serif text-2xl">
            {
              {
                GDP: "Economic output",
                CPI: "Consumer prices",
                WPI: "Wholesale prices",
                IIP: "Industrial production",
              }[r.indicator]
            }
          </h2>
          <strong>{r.indicator}</strong> · Base {r.base_year} ·{" "}
          {r.indicator === "WPI" ? "OEA via MoSPI" : "MoSPI / NSO"}
          {typeof r.value === "number" &&
            Number.isFinite(r.value) &&
            r.value > 0 && (
              <p className="tabular-nums">
                <strong className="text-2xl">
                  {r.indicator === "GDP" ? "₹" : ""}
                  {r.value.toLocaleString("en-IN", {
                    maximumFractionDigits: 6,
                  })}
                </strong>{" "}
                {r.indicator === "GDP"
                  ? "crore at constant prices"
                  : "index points"}
              </p>
            )}
          <p>
            {r.indicator === "GDP" ? "Quarter" : "Month"} starting{" "}
            {indiaDate(r.period)} ·{" "}
            {r.classification ?? "Release status unverified"}
          </p>
          <p>
            {!r.next_release
              ? "Release schedule unknown"
              : today < r.next_release
                ? "Awaiting scheduled release"
                : today === r.next_release
                  ? "Scheduled today · publication not yet verified"
                  : "Scheduled date passed · check source for updates"}
          </p>
          <p>
            Published {indiaDate(r.published_at)} · Next scheduled release{" "}
            {indiaDate(r.next_release)}
          </p>
          <small>
            {r.check_status === "failed"
              ? "Update failed. Showing cached data."
              : "Cached official data."}{" "}
            Retrieved {indiaDate(r.retrieved_at)} · Last successful check{" "}
            {indiaDate(r.checked_at)} · Revised periods {r.revised_periods}
          </small>
          <div>
            <a
              className="mr-4"
              href={"/indicators/" + r.indicator.toLowerCase()}
            >
              Explore {r.indicator} →
            </a>
            <a
              href={
                "/status?indicator=" + r.indicator.toLowerCase() + "#archive"
              }
            >
              History & revisions
            </a>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function StatusPage({ searchParams }: { searchParams: Params }) {
  return (
    <>
      <PageHeader
        eyebrow="Data & releases"
        title="Where our numbers come from"
        lede="The reference period tells you when activity happened. Publication can come later. A scheduled date alone cannot confirm a release."
      />
      <nav className="source-nav" aria-label="Data and sources">
        <a href="#archive">History, revisions & downloads ↓</a>
        <a href="https://www.mospi.gov.in/">MoSPI ↗</a>
        <a href="https://eaindustry.nic.in/">Wholesale prices · OEA ↗</a>
        <Retry />
      </nav>
      <Panel
        title="Latest readings and upcoming releases"
        footnote="Revision counts reflect observed changes in archived headline values. Historical release coverage is incomplete. Retrieval and checks describe this archive. Separate processing and revision dates may be unknown. Linked histories join earlier bases for research."
      >
        <Suspense
          fallback={
            <LoadingPanel size="releases" label="Checking publication dates…" />
          }
        >
          <EconomicReleases />
        </Suspense>
      </Panel>
      <details className="controls-fold">
        <summary>Why do readings change and forecasts stay pending?</summary>
        <p>
          Agencies publish early estimates while some responses are still
          arriving. A later release can revise the same month or quarter.
          Compare the archived versions below.
        </p>
        <p>
          A forecast needs a matching official reading published after it was
          issued. If we cannot verify the publication time or the series has
          changed, we withhold the score.
        </p>
      </details>
      <Suspense fallback={<LoadingPanel label="Loading history…" />}>
        <Research panel={Archive} path="/status" params={searchParams} />
      </Suspense>
      <details className="controls-fold">
        <summary>Technical service information</summary>{" "}
        <Panel
          title="Services"
          footnote="If a service is unavailable, please try again shortly."
        >
          {apiConfigProblem() && (
            <p
              role="alert"
              className="mb-3 rounded border border-warn px-3 py-2 text-sm text-warn"
            >
              Service configuration unavailable.
            </p>
          )}
          <Suspense
            fallback={
              <LoadingPanel size="services" label="Checking services…" />
            }
          >
            <ServiceStatus /><HealthList/>
          </Suspense>
        </Panel>
      </details>
    </>
  );
}
