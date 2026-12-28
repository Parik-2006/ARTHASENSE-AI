import { LoadingPanel } from "@/components/ui/loading";
import { Scenarios } from "@/components/research/scenarios";
import { Suspense } from "react";
import { Research, type Params } from "@/components/research/server";
import { PageHeader } from "@/components/ui/primitives";
export const metadata = { title: "Scenarios" };
export default function Page({ searchParams }: { searchParams: Params }) {
  return (
    <>
      <PageHeader
        eyebrow="Research"
        title="Scenarios"
        lede="Compare hypothetical economic paths from an official starting observation."
      />
      <Suspense fallback={<LoadingPanel />}>
        <Research panel={Scenarios} path="/scenarios" params={searchParams} />
      </Suspense>
    </>
  );
}
