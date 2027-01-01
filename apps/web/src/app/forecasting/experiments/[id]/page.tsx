import { readHistory } from "@/components/intelligence/life/data";
import { validHistory } from "@/components/research/validation";
import { codes } from "@/components/research/math";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RunDetailView } from "@/components/forecasting/run-detail";
import { PageHeader } from "@/components/ui/primitives";
import { getRunDetail, getRunForecasts } from "@/lib/api";
import { loadErrorText } from "@/lib/forecasting";

export const metadata: Metadata = { title: "Experiment" };

async function Data({ id }: { id: number }) {
  const [run, rows] = await Promise.all([getRunDetail(id), getRunForecasts(id)]);
  if (!run.ok && run.error === "Not found") notFound();
  if (!run.ok || !rows.ok)
    return (
      <p role="alert" className="rounded-md border border-up bg-surface px-4 py-3 text-sm text-up">
        {loadErrorText("this experiment", run.ok ? (rows.ok ? "" : rows.error) : run.error)}
      </p>
    );
  const record = run.data;
  const code = codes.find((c) => c === record.indicator?.toLowerCase());
  const response = code && await readHistory(code).catch(() => null);
  const archive = code && response?.status === 200 && validHistory(response.body,code) ? response.body : null;
  const revised = archive?.history.filter((x) =>
    record.training_start && x.period >= record.training_start && x.period <= record.training_cutoff &&
    archive.revisions.some((old) => old.period === x.period && old.value !== x.value) &&
    x.published && Date.parse(x.published) > Date.parse(record.created_at)
  );
  return <>
    <p className="mb-3 text-sm text-ink-muted">
      ArthaSense research · Stored {record.created_at.slice(0,10)} · Input cutoff {record.training_cutoff || "unavailable"}.{" "}
      {revised?.length ? "A later official revision affects the training period. This saved run predates the revised release." :
        "The exact input vintage cannot be confirmed from publication dates alone."}{" "}
      <Link className="underline" href={"/status?indicator="+(code??"")+"#archive"}>Training observations</Link> ·{" "}
      <Link className="underline" href="/methodology">Method</Link> ·{" "}
      <Link className="underline" href="/report-card">Evaluation</Link>
    </p>
    <RunDetailView run={record} rows={rows.data.items} totalRows={rows.data.total} />
  </>;
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  return (
    <>
      <PageHeader
        eyebrow="Experiment"
        title={`Run #${id}`}
        lede={
          <Link href="/forecasting/experiments" className="underline">
            Back to all experiments
          </Link>
        }
      />
      <Suspense
        fallback={<div role="status" aria-label="Loading" className="h-64 animate-pulse rounded-md border border-rule bg-surface" />}
      >
        <Data id={Number(id)} />
      </Suspense>
    </>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div role="status" aria-label="Loading" className="h-64 animate-pulse rounded-md border border-rule bg-surface" />}>
      <Content params={params} />
    </Suspense>
  );
}
