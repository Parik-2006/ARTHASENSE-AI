import { Suspense } from "react";
import { ForecastIndicatorPage, ForecastOverviewPage } from "../forecast-pages";
import { Experience } from "./experience";
import { readStock } from "./load";
import { indicators, durations, methods, type Choice } from "./records";
import "./predict.css";
export type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
type Route = Props & { fixed?: "cpi" | "wpi" };
function picked<T extends string>(v: unknown, options: T[]) {
  if (typeof v !== "string") return [];
  return [
    ...new Set(
      v.split(",").filter((x): x is T => options.some((k) => k === x)),
    ),
  ];
}
async function Data({ searchParams, fixed }: Route) {
  const q = await searchParams;
  if (q.view === "research")
    return fixed ? (
      <ForecastIndicatorPage id={fixed} />
    ) : (
      <ForecastOverviewPage />
    );
  const stocks = await Promise.all(
    (fixed ? [fixed] : indicators).map(readStock),
  );
  const codes = fixed ? [fixed] : picked(q.codes, indicators);
  const models = picked(q.models ?? q.model, methods);
  const months = durations.find((m) => String(m) === q.horizon) ?? 6;
  const initial: Choice | undefined =
    codes.length && models.length ? { codes, models, months } : undefined;
  return (
    <Experience
      key={JSON.stringify(initial)}
      stocks={stocks}
      fixed={fixed}
      initial={initial}
    />
  );
}
export function PredictionPage(props: Route) {
  return (
    <Suspense
      fallback={
        <p role="status" className="min-h-[86vh] py-8">
          Checking saved predictions…
        </p>
      }
    >
      <Data {...props} />
    </Suspense>
  );
}
