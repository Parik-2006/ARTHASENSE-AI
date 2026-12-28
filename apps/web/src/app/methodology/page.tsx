import { LoadingPanel } from "@/components/ui/loading";
import { Methods } from "@/components/research/methods";
import { Suspense } from "react";
import { Research, type Params } from "@/components/research/server";
import { PageHeader } from "@/components/ui/primitives";
export const metadata = { title: "Methodology" };
export default function Page({ searchParams }: { searchParams: Params }) {
  return (
    <>
      <PageHeader
        eyebrow="Research"
        title="Methodology"
        lede="Explore the calculations behind the indicators, models and evaluation results."
      />
      <Suspense fallback={<LoadingPanel />}>
        <Research panel={Methods} path="/methodology" params={searchParams} />
      </Suspense>
    </>
  );
}
