import { catalogue } from "@/lib/ask/load";
export async function GET() {
  return Response.json(await catalogue(), { headers: { "Cache-Control": "no-store" } });
}
