import { PRODUCTION_API_URL, normalizeBaseUrl } from "@/lib/api-config";

/** Only publish validated build identifiers, never configuration values. */
export function GET() {
  const headers = new Headers({ "Cache-Control": "no-store" });
  const commit = process.env.VERCEL_GIT_COMMIT_SHA ?? "";
  const deployment = process.env.VERCEL_DEPLOYMENT_ID ?? "";
  if (/^[a-f0-9]{40}$/.test(commit)) headers.set("X-ArthaSense-Commit", commit);
  if (/^dpl_[A-Za-z0-9]+$/.test(deployment)) headers.set("X-ArthaSense-Deployment", deployment);
  headers.set("X-ArthaSense-Production-API",
    String(normalizeBaseUrl(process.env.ARTHASENSE_API_URL) === PRODUCTION_API_URL));
  return Response.json({ status: "ok", service: "arthasense-web" }, { headers });
}
