import type { GdpResult } from "@/lib/gdp";
import type { IndicatorBundle } from "@/lib/overview-data";
import { Pulse } from "./pulse";
import { Pillars } from "./pillars";
import { currentSeries } from "./pulse-data";

export function OverviewFinal({
  bundles,
  gdp,
}: {
  bundles: IndicatorBundle[];
  gdp: GdpResult;
}) {
  const series = currentSeries(bundles, gdp);
  return (
    <>
      <Pulse series={series} />
      <Pillars series={series} />
    </>
  );
}
