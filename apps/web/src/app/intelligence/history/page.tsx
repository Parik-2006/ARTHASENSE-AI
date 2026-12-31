import { Suspense } from "react";
import { HistoricalAnalysis } from "@/components/overview/historical-analysis";
import { LoadingPanel } from "@/components/ui/loading";
import { PageHeader } from "@/components/ui/primitives";
import { getGdp } from "@/lib/api";
import { loadBundles } from "@/lib/overview-data";

export const metadata = { title: "Historical comparisons" };

async function History() {
  const [bundles, gdp] = await Promise.all([loadBundles(), getGdp()]);
  return <HistoricalAnalysis bundles={bundles} gdp={gdp} />;
}

export default function HistoryPage() {
  return (
    <>
      <PageHeader
        eyebrow="Economic Intelligence"
        title="Historical comparisons"
        lede="Explore earlier base years or compare annual changes across complete quarters."
      />
      <a className="text-accent underline" href="#compare">
        Compare all four indicators by quarter ↓
      </a>
      <Suspense fallback={<LoadingPanel />}>
        <History />
      </Suspense>
    </>
  );
}
