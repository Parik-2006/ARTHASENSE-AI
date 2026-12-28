import Link from "next/link";
import { apiGet, getHeadlines } from "@/lib/api";
import { validHistory, validRuns } from "./validation";
import { codes } from "./math";
import { Tabs, Links } from "./ui";
import { Methods } from "./methods";
import { Card } from "./card";
import { Archive, Gdp } from "./archive";
import { Scenarios } from "./scenarios";
import "./research.css";

const panels = {
  "/methodology": Methods,
  "/scenarios": Scenarios,
  "/report-card": Card,
  "/status": Archive,
  "/intelligence": Gdp,
};
export type Params = Promise<Record<string, string | string[] | undefined>>;
export async function Research({
  path,
  params,
}: {
  path: keyof typeof panels;
  params?: Params;
}) {
  const query = await params;
  const selected = query?.indicator;
  const code =
    codes.find((c) => c === selected) ??
    (path === "/scenarios" || path === "/report-card" ? "cpi" : "gdp");
  const Panel = panels[path];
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
  const ready = archive && (!fetchRuns || runs);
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
      {ready && archive ? (
        <Panel
          key={code}
          code={code}
          archive={archive}
          runs={runs ?? []}
          heads={heads.flatMap((h) =>
            typeof h.value === "number" &&
            Number.isFinite(h.value) &&
            h.value > 0
              ? [{ ...h, value: h.value }]
              : [],
          )}
        />
      ) : (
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
      )}
      {path !== "/status" &&
        path !== "/intelligence" &&
        path !== "/report-card" && <Links code={code} />}
    </div>
  );
}
