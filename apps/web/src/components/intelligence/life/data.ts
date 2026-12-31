import { cache } from "react";
import { apiGet } from "@/lib/api";
import { validHistory } from "@/components/research/validation";
import { type Obs, type Code } from "@/components/research/math";
import type { Series } from "./math";
// Share the same validated input during a single server render only.
export const readHistory = cache((code: Code) =>
  apiGet("/api/v1/research/" + code + "/history", { attempts: 1 }),
);

function point({
  period,
  value,
  base,
  unit,
  classification,
  kind,
  release,
  published,
  source,
}: Obs) {
  return {
    period,
    value,
    base,
    unit,
    classification,
    kind,
    release,
    published,
    source,
  };
}
export async function readings(full: boolean): Promise<Series[]> {
  return Promise.all(
    (["cpi", "wpi", "iip", "gdp"] as Code[]).map(async (code) => {
      const data = await readHistory(code).catch(() => null);
      const a =
        data?.status === 200 && validHistory(data.body, code)
          ? data.body
          : null;
      const history = a?.history ?? [];
      return {
        code,
        history: (full
          ? history
          : history.filter((x) => x.kind === "official current").slice(-1)
        ).map(point),
        revisions: full && a ? a.revisions.map(point) : [],
      };
    }),
  );
}
