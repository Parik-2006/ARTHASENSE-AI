import "../forecasting/studio.css";
import "@/components/intelligence/life/life.css";
import "@/components/research/guidebook/book.css";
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
        title="AI forecast report card"
        lede="How far off were the predictions? Compare past tests or check a forecast made before publication."
      />
      <Suspense fallback={<LoadingPanel />}>
        <Research panel={Card} path="/report-card" params={searchParams} />
      </Suspense>
    </>
  );
}
