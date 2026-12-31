import { load } from "@/components/intelligence/story/load";
export async function GET() {
  const payload = await load();
  return Response.json(payload, {
    headers: { "Cache-Control": "private, max-age=60" },
  });
}
