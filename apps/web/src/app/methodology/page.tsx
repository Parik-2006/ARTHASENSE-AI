import "../forecasting/studio.css";
import "@/components/intelligence/life/life.css";
import "@/components/research/guidebook/book.css";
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
        title="Inside ArthaSense"
        lede="Follow an official reading through validation, forecasting and evaluation. Change a number or replay a historical test."
      />
      <Suspense fallback={<LoadingPanel />}>
        <Research panel={Methods} path="/methodology" params={searchParams} />
      </Suspense>
    </>
  );
}
