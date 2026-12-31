import { LoadingPanel } from "@/components/ui/loading";
import { Scenarios } from "@/components/research/scenarios";
import { Suspense } from "react";
import { Research, type Params } from "@/components/research/server";
import { PageHeader } from "@/components/ui/primitives";
import { Buy } from "@/components/intelligence/buy";
import "./buy.css";
import { Lab } from "@/components/intelligence/life/lab";
import { readings } from "@/components/intelligence/life/data";
import "@/components/intelligence/life/life.css";
async function Experiments() {
  return <Lab data={await readings(false)} />;
}
export const metadata = { title: "Scenarios" };
export default function Page({ searchParams }: { searchParams: Params }) {
  return (
    <>
      <PageHeader
        eyebrow="Scenarios"
        title="What could change for you?"
        lede="Explore pay, everyday costs and the economy with assumptions you control."
      />
      <Suspense fallback={<LoadingPanel />}>
        <Experiments />
      </Suspense>
      <Buy />
      <div id="research" className="life">
        <h2>Research scenarios</h2>
      </div>
      <Suspense fallback={<LoadingPanel />}>
        <Research panel={Scenarios} path="/scenarios" params={searchParams} />
      </Suspense>
    </>
  );
}
