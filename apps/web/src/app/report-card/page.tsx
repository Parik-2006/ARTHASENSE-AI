import { LoadingPanel } from "@/components/ui/loading";
import { Card } from "@/components/research/card";
import { Suspense } from "react";
import { Research, type Params } from "@/components/research/server";
import { PageHeader } from "@/components/ui/primitives";
export const metadata = { title: "Report Card" };
export default function Page({ searchParams }: { searchParams: Params }) {
  return (
    <>
      <PageHeader
        eyebrow="Research"
        title="Report Card"
        lede="Inspect historical errors and track forecasts against official releases."
      />
      <Suspense fallback={<LoadingPanel />}>
        <Research panel={Card} path="/report-card" params={searchParams} />
      </Suspense>
    </>
  );
}
