import { LoadingPanel } from "@/components/ui/loading";
import { Archive } from "@/components/research/archive";
import { Research,type Params } from "@/components/research/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Panel, StatusPill } from "@/components/ui/primitives";
import { apiConfigProblem, getApiHealth, getHeadlines } from "@/lib/api";
import { apiTone, dbTone } from "@/lib/health";

export const metadata: Metadata = { title: "System status" };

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
        <dt>
          API (FastAPI)
        </dt>
        <dd className="text-right">
          <StatusPill tone={apiTone(result)}>
            {result.reachable ? result.health.status : "Unreachable"}
          </StatusPill>
          {!result.reachable && <p className="figure mt-1 text-xs text-ink-muted">Retry shortly.</p>}
        </dd>
      </div>
      <div className="flex items-center justify-between gap-4 py-3">
        <dt>Database (PostgreSQL)</dt>
        <dd className="text-right">
          <StatusPill tone={dbTone(result)}>
            {result.reachable ? result.health.database.status.replace("_", " ") : "Unknown (API unreachable)"}
          </StatusPill>
        </dd>
      </div>
    </dl>
  );
}

const indiaDate = (value: string | null) => value
  ? new Date(value).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" })
  : "Unverified";

async function EconomicReleases() {
  const rows = await getHeadlines();
  const today = new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Kolkata"});
  if (!rows.length) return <p>Verified release metadata unavailable.</p>;
  return <ul className="divide-y divide-rule text-sm">
    {rows.map((r) => <li key={r.indicator} className="py-3">
      <strong>{r.indicator} · {r.base_year}</strong> · {r.indicator === "WPI" ? "OEA via MoSPI" : "MoSPI / NSO"}
      <p>{r.indicator === "GDP" ? "Quarter" : "Month"} starting {indiaDate(r.period)} · {r.classification ?? "Release status unverified"}</p>
      <p>{!r.next_release ? "Release schedule unknown" : today < r.next_release ? "Awaiting scheduled release" : today===r.next_release?"Scheduled today · publication not yet verified":"Scheduled date passed · check source for updates"}</p>
      <p>Published {indiaDate(r.published_at)} · Next scheduled release {indiaDate(r.next_release)}</p>
      <p className="text-ink-muted">{r.check_status === "failed" ? "Update failed. Showing cached data." : "Cached official data."} Imported {indiaDate(r.retrieved_at)} · Last successful check {indiaDate(r.checked_at)} · Revised periods {r.revised_periods}</p>
    </li>)}
  </ul>;
}

export default function StatusPage({searchParams}:{searchParams:Params}) {
  return (
    <>
      <PageHeader
        eyebrow="Availability"
        title="System status"
        lede="Current service availability."
      />
      <Panel
        title="Services"
        footnote="If a service is unavailable, please try again shortly."
      >
        {apiConfigProblem() && (
          <p role="alert" className="mb-3 rounded border border-warn px-3 py-2 text-sm text-warn">
            Service configuration unavailable.
          </p>
        )}
        <Suspense fallback={<LoadingPanel size="services" label="Checking services…" />}>
          <ServiceStatus />
        </Suspense>
      </Panel>
      <p className="my-3"><a href="/status" className="text-accent underline">Refresh local release status</a></p>
      <Panel title="Economic releases" footnote="Revision counts reflect observed changes in archived headline values. Historical release coverage is incomplete.">
        <Suspense fallback={<LoadingPanel size="releases" label="Checking publication dates…" />}>
          <EconomicReleases />
        </Suspense>
      </Panel>
      <Suspense fallback={<LoadingPanel label="Loading history…" />}><Research panel={Archive} path="/status" params={searchParams}/></Suspense>
    </>
  );
}
