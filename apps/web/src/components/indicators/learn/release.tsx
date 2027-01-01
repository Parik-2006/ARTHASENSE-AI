import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { connection } from "next/server";
import { period } from "@/components/overview/pulse-data";
import type { Dataset } from "./explorer";
import observations from "./observations.json";
type Code = keyof typeof observations.data;
type Snapshot = {
  rows: Dataset["rows"];
  verified?: string;
  attempt?: string;
  updated?: string;
  error?: boolean;
  revisions: {
    when: string;
    n: number;
    group: string;
    name: string;
    old: number;
    value: number;
    oldRate: number | null;
    rate: number | null;
  }[];
};
export async function snapshot(id: Code): Promise<Snapshot> {
  await connection();
  const fallback = () => ({
    rows: observations.data[id].map((r) => ({
      ...r,
      url: observations.links[r.url],
    })),
    revisions: [],
  });
  // The worker publishes to a local filesystem. Serverless deployments use
  // the reviewed edition shipped in this build until a shared store exists.
  if (process.env.VERCEL) return { ...fallback(), error: true };
  try {
    const release: Snapshot = JSON.parse(
      await readFile(
        join(homedir(), ".arthasense", "components-v1", id, "active.json"),
        "utf8",
      ),
    );
    if (
      release.rows.length >= observations.data[id].length &&
      release.rows.every(
        (r) =>
          Number.isInteger(r.n) &&
          Number.isFinite(r.value) &&
          (r.url.startsWith("https://api.mospi.gov.in/api/") ||
            r.url.startsWith("https://eaindustry.nic.in/")),
      )
    )
      return {
        ...release,
        error:
          release.error ||
          !release.verified ||
          !(Date.now() - Date.parse(release.verified) <= 48 * 3600000),
      };
  } catch {
    return { ...fallback(), error: true };
  }
  return { ...fallback(), error: true };
}
const display = (s?: string) =>
  s ? s.slice(0, 16).replace("T", " ") + " IST" : "Unavailable";
export function Health({
  data,
  id,
  headline,
}: {
  data: Snapshot;
  id: Code;
  headline?: number;
}) {
  const { rows, verified, updated, error, revisions, attempt } = data;
  const end = Math.max(...rows.map((r) => r.n));
  const recent = rows.find((r) => r.n === end)!;
  return (
    <details className="text-sm py-1" id={"components-" + id}>
      <summary>
        {id.toUpperCase()} breakdown · {period(id, end)} ·{" "}
        {id === "wpi" ? "OEA" : "MoSPI"} ·{" "}
        {error
          ? "Showing last verified data"
          : headline && headline > end
            ? "New release awaiting verification"
            : headline && headline < end
              ? "Headline covers an earlier period"
              : "Verified " + display(verified)}{" "}
        · {revisions.length} revisions
      </summary>
      <p>
        {period(id, Math.min(...rows.map((r) => r.n)))} – {period(id, end)} ·
        Base {id === "cpi" ? "2024" : "2022–23"} ·{" "}
        {rows.length.toLocaleString("en-IN")} readings ·{" "}
        <a className="underline" href={recent.url}>
          Official table ↗
        </a>
      </p>
      <p>
        Last check started {display(attempt)} · Last verified{" "}
        {display(verified)} · Last change{" "}
        {updated
          ? display(updated)
          : "No recorded change since the reference edition"}
        . Component publication dates and estimate status are unavailable unless
        explicitly listed. See the headline calendar separately.
      </p>
      {revisions.map((r, i) => (
        <p key={i}>
          {period(id, r.n)} · {r.group} · {r.name} · {r.old} → {r.value}{" "}
          {r.rate != null && " · " + r.oldRate + "% → " + r.rate + "%"} ·
          detected {display(r.when)}
        </p>
      ))}
    </details>
  );
}
export async function HealthList() {
  return (
    <div>
      {await Promise.all(
        (["cpi", "wpi", "iip", "gdp"] as const).map(async (id) => (
          <Health key={id} data={await snapshot(id)} id={id} />
        )),
      )}
    </div>
  );
}
