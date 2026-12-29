import { LoadingPanel } from "@/components/ui/loading";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ComparisonView } from "@/components/forecasting/comparison-view";
import { summarize } from "@/components/forecasting/forecast-pages";
import { getComparison } from "@/lib/api";
import { loadIndicatorForecast } from "@/lib/forecast-data";
import { comparisonSelection } from "@/lib/forecasting";

export const metadata: Metadata = { title: "Model comparison" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function Data({ searchParams }: Props) {
  const params = await searchParams;
  const first = (v: string | string[] | undefined) =>
    Array.isArray(v) ? v[0] : v;
  const { indicator, horizon } = comparisonSelection(
    first(params.indicator),
    first(params.horizon),
  );
  // Overlap the requested comparison with history and model discovery.
  // Reuse its promise when the horizon is also offered by a stored run.
  const requested = getComparison(indicator, horizon);
  const [loaded, comparison] = await Promise.all([
    loadIndicatorForecast(indicator, (id, h) =>
      id === indicator && h === horizon ? requested : getComparison(id, h),
    ),
    requested,
  ]);
  const selected = summarize(loaded).selected;
  const fallback = horizon in loaded.comparisons ? null : comparison;
  const result = fallback?.ok
    ? fallback.data
    : (loaded.comparisons[horizon] ?? null);
  const choice = selected?.evidence.set
    ? {
        model: selected.view.model,
        horizon: selected.view.horizon,
        runId: selected.evidence.set.model.run_id,
      }
    : null;
  return (
    <ComparisonView
      data={{ [`${indicator}-${horizon}`]: result }}
      series={loaded.info ? [loaded.info] : []}
      defaults={{ [indicator]: choice }}
      status={{ [indicator]: loaded.status }}
      apiError={
        result
          ? undefined
          : fallback && !fallback.ok
            ? fallback.error
            : (loaded.error ?? "Comparison unavailable")
      }
    />
  );
}

export default function Page({ searchParams }: Props) {
  return (
    <>
      <header className="mb-6 max-w-3xl">
        <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          Model comparison
        </h1>
        <p className="mt-2 text-base text-ink-muted">
          Eight forecasting methods, scored on past periods they had not seen.
          Models are compared only on identical test periods.
        </p>
      </header>
      <Suspense
        fallback={
          <LoadingPanel label="Loading forecast evidence…" />
        }
      >
        <Data searchParams={searchParams} />
      </Suspense>
    </>
  );
}
