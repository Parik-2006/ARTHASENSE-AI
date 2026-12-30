import { PageContent } from "@/components/indicators/learn/page-content";
import { national } from "@/components/indicators/learn/sources";
import type { Metadata } from "next";
import { Suspense } from "react";
import { GdpDetail } from "@/components/indicators/learn/research";
import { DetailSkeleton } from "@/components/indicators/indicator-page";
import { PageHeader } from "@/components/ui/primitives";
import { getGdp, getGva } from "@/lib/api";

export const metadata: Metadata = { title: "Gross Domestic Product (GDP)" };

async function Data() {
  // Server-side: FastAPI reads the stored National Accounts series from PostgreSQL. MoSPI is never called from here.
  const [gdp, gva] = await Promise.all([getGdp(), getGva()]);
  const story = national(gdp, gva);
  const details = <GdpDetail gdp={gdp} gva={gva} />;
  return story ? (
    <PageContent story={story}>{details}</PageContent>
  ) : (
    <>
      <PageHeader eyebrow="Indicators" title="Gross Domestic Product (GDP)" />
      {details}
    </>
  );
}

export default function GdpPage() {
  return (
    <>
      <Suspense fallback={<DetailSkeleton />}>
        <Data />
      </Suspense>
    </>
  );
}
