import Link from "next/link";
import { apiGet, getHeadlines } from "@/lib/api";
import { validHistory, validRuns } from "./validation";
import { codes } from "./math";
import { Tabs, Links } from "./ui";
import type { ComponentType } from "react";
import type { Data } from "./math";
import "./research.css";
import { Workshop } from "./guidebook/workshop";

export type Params = Promise<Record<string, string | string[] | undefined>>;
export async function Research({
  path,
  panel: Panel,
  params,
}: {
  path:
    | "/methodology"
    | "/scenarios"
    | "/status"
    | "/intelligence"
    | "/report-card";
  panel: ComponentType<Data>;
  params?: Params;
}) {
  const query = await params;
  const selected = query?.indicator;
  const code =
    codes.find((c) => c === selected) ??
    (path === "/scenarios" || path === "/report-card" || path === "/methodology"
      ? "cpi"
      : "gdp");

  const base = "/api/v1/research/" + code;
  const fetchRuns = path === "/report-card" || path === "/methodology";
  const [history, evidence, heads] = await Promise.all([
    apiGet(base + "/history", { attempts: 1 }).catch(() => null),
    fetchRuns
      ? apiGet(base + "/evidence", { attempts: 1 }).catch(() => null)
      : null,
    path === "/scenarios" ? getHeadlines() : [],
  ]);
  const archive =
    history?.status === 200 && validHistory(history.body, code)
      ? history.body
      : null;
  const runs =
    evidence?.status === 200 && validRuns(evidence.body) ? evidence.body : null;
  // Only Status exports the full archive. Keep unneeded sectors, revisions
  // and older components out of the serialized server/client boundary.
  const ready = archive && (!fetchRuns || runs);
  const compact =
    archive && path !== "/status"
      ? {
          ...archive,
          revisions: [],
          sectors: path === "/intelligence" ? archive.sectors : [],
          history:
            path === "/scenarios"
              ? archive.history.filter((o) => o.kind === "official current")
              : archive.history,
        }
      : archive;
  return (
    <div
      className="research"
      id={
        path === "/status"
          ? "archive"
          : path === "/intelligence"
            ? "gdp-analysis"
            : undefined
      }
    >
      {path !== "/intelligence" && <Tabs code={code} path={path} />}
      {selected && selected !== code && (
        <p role="alert">Unknown indicator. Showing {code.toUpperCase()}.</p>
      )}
      {ready && compact ? (
        <Panel
          key={code}
          code={code}
          archive={compact}
          runs={
            path === "/methodology"
              ? (runs?.filter(
                  (r) => r.kind === "backtest" && r.state === "completed",
                ) ?? [])
              : (runs ?? [])
          }
          heads={heads.flatMap((h) =>
            typeof h.value === "number" &&
            Number.isFinite(h.value) &&
            h.value > 0
              ? [{ ...h, value: h.value }]
              : [],
          )}
        />
      ) : (
        <>
          {" "}
          {path === "/methodology" && <Workshop />}
          <p role="alert">
            Research data unavailable.{" "}
            <a className="underline" href={path + "?indicator=" + code}>
              Retry
            </a>{" "}
            or{" "}
            <Link className="underline" href="/status">
              check service status
            </Link>
            .
          </p>
        </>
      )}
      {path !== "/status" &&
        path !== "/intelligence" &&
        path !== "/report-card" && <Links code={code} />}
    </div>
  );
}
