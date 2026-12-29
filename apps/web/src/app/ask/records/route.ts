import { apiGet } from "@/lib/api";
import { codes } from "@/components/research/math";
import { validRuns } from "@/components/research/validation";
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("series");
  const code = codes.find((c) => c === id);
  if (!code) return new Response(null, { status: 400 });
  const result = await apiGet("/api/v1/research/" + code + "/evidence", { attempts: 1, timeoutMs: 8000 }).catch(
    () => null,
  );
  if (result?.status !== 200 || !validRuns(result.body)) return new Response(null, { status: 503 });
  return Response.json(result.body, { headers: { "Cache-Control": "no-store" } });
}
