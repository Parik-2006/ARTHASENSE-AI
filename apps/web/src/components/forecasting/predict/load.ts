import { apiGet } from "@/lib/api";
import { validHistory, validRuns } from "@/components/research/validation";
import { readHistory } from "@/components/intelligence/life/data";
import { collect, type Stock } from "./records";
import type { Code } from "@/components/research/math";
export async function readStock(code: Code): Promise<Stock> {
  try {
    const [a, b] = await Promise.all([
      readHistory(code),
      apiGet("/api/v1/research/" + code + "/evidence", {
        attempts: 1,
        timeoutMs: 20000,
      }),
    ]);
    if (
      a.status === 200 &&
      b.status === 200 &&
      validHistory(a.body, code) &&
      validRuns(b.body)
    )
      return collect(code, a.body, b.body);
  } catch {
    /* The other indicators can still load independently. */
  }
  return { code, failed: true, estimates: [], history: [] };
}
