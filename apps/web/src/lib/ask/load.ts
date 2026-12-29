import { getGdp, getIndicator } from "../api";
import { gdpObservations, gdpSource } from "../forecast-meta";
import { sourceFor } from "../source";
import { CONFIGS } from "../indicators";
import { codes } from "@/components/research/math";
import type { Collection } from "./evidence";
export async function catalogue() {
  const previous = getIndicator("cpi", "?limit=240&series=back").catch(() => null);
  const results = await Promise.allSettled(
    codes.map(async (code): Promise<Collection | null> => {
      if (code === "gdp") {
        const r = await getGdp();
        if (!r.ok) return null;
        const source = gdpSource(r.data);
        if (
          source.url ===
          "https://api.mospi.gov.in/api/nas/getNASData?base_year=2022-23&series=Current&frequency_code=Quarterly"
        )
          source.url += "&indicator_code=5&limit=100&page=1";
        return { code, rows: gdpObservations(r.data), source };
      }
      const config = CONFIGS[code],
        r = await getIndicator(code, config.apiQuery);
      if (!r.ok || r.data.kind !== code) return null;
      const back = code === "cpi" ? await previous : null;
      return {
        code,
        rows: r.data.observations,
        source: sourceFor(config, r.data),
        back:
          back?.ok && back.data.series === "back" && back.data.baseYear === r.data.baseYear
            ? { code, rows: back.data.observations, source: sourceFor(config, back.data) }
            : undefined,
      };
    }),
  );
  return results.flatMap((r) => (r.status === "fulfilled" && r.value ? [r.value] : []));
}
