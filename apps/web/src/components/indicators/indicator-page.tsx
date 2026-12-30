import { getIndicator } from "@/lib/api";
import { PageContent } from "@/components/indicators/learn/page-content";
import { monthly } from "@/components/indicators/learn/sources";
import { Suspense } from "react";
import { MonthlyDetail } from "@/components/indicators/learn/research";
import { PageHeader } from "@/components/ui/primitives";
import type { IndicatorConfig } from "@/lib/indicators";
import { loadAllSeries } from "@/lib/series-data";

export function DetailSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading data"
      className="animate-pulse space-y-5 min-h-screen"
    >
      <div className="h-12 rounded-md border border-rule bg-surface" />
      <div className="h-20 rounded-md border border-rule bg-surface" />
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="h-80 rounded-md border border-rule bg-surface" />
        <div className="h-80 rounded-md border border-rule bg-surface" />
      </div>
    </div>
  );
}

async function Data({ config }: { config: IndicatorConfig }) {
  // Server-side: reads every stored official series via FastAPI (PostgreSQL). MoSPI is never called from here.
  const [bundles, consumer] = await Promise.all([
    loadAllSeries(config.key),
    config.key === "wpi" ? getIndicator("cpi") : null,
  ]);
  const story = monthly(
    config.key,
    bundles,
    consumer?.ok && consumer.data.baseYear === "2024"
      ? consumer.data.observations
      : [],
  );
  const details = <MonthlyDetail config={config} bundles={bundles} />;
  return story ? (
    <PageContent story={story}>{details}</PageContent>
  ) : (
    <>
      <PageHeader eyebrow="Indicators" title={config.title} />
      {details}
    </>
  );
}

export function IndicatorPage({ config }: { config: IndicatorConfig }) {
  return (
    <>
      <Suspense fallback={<DetailSkeleton />}>
        <Data config={config} />
      </Suspense>
    </>
  );
}
