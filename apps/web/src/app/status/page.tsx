import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Panel, StatusPill } from "@/components/ui/primitives";
import { apiConfigProblem, getApiHealth } from "@/lib/api";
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

export default function StatusPage() {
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
        <Suspense fallback={<p className="py-3 text-sm text-ink-muted">Checking services…</p>}>
          <ServiceStatus />
        </Suspense>
      </Panel>
    </>
  );
}
