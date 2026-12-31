"use client";
import { decode, type Encoded } from "./pack";
import { useMemo, useEffect, useState } from "react";

import {
  at,
  annual,

  show,
  period,
  update,
  type Reading,
  type Series,
} from "./math";


const why = {
  cpi: "When a basket costs more, a fixed sum buys less. Your spending mix may differ from the national basket.",
  wpi: "Wholesale prices cover goods before retail. Services, margins and taxes can make consumer prices move differently.",
  iip: "This tracks industrial output. The wider economy also includes farming and services.",
  gdp: "Real GDP measures output after adjusting for prices. Different sectors can grow at different rates.",
};
export function Source({ x }: { x: Reading }) {
  return (
    <small>
      {x.kind} · {x.classification ?? "status unspecified"} ·{" "}
      {x.published
        ? "Published " + x.published.slice(0, 10)
        : "Publication date unavailable"}{" "}
      · <a href={x.source}>Official source</a> · {x.release}
    </small>
  );
}
const key = "artha.study.brief.v1";
function Visits({ data }: { data: Series[] }) {
  const [message, set] = useState<string[]>([]);
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = localStorage.getItem(key);
        let old: Series[] = [];
        try {
          const parsed = JSON.parse(raw ?? "[]");
          if (Array.isArray(parsed)) old = parsed;
        } catch {}
        const lines: string[] = [],
          next: Series[] = [];
        for (const s of data) {
          const saved = old.find(
            (x) =>
              x?.code === s.code &&
              Array.isArray(x.history) &&
              x.history.every(
                (r) =>
                  r &&
                  typeof r.period === "string" &&
                  /^\d{4}-(0[1-9]|1[0-2])-01$/.test(r.period) &&
                  typeof r.base === "string" &&
                  typeof r.unit === "string" &&
                  Number.isFinite(r.value),
              ),
          );
          if (saved)
            lines.push(
              ...update(s, saved).map((v) => s.code.toUpperCase() + " · " + v),
            );
          const list =
            s.history.length &&
            (!saved ||
              s.history.at(-1)!.period >= (saved.history.at(-1)?.period ?? ""))
              ? s.history
              : (saved?.history ?? []);
          next.push({
            code: s.code,
            history: list
              .slice(-24)
              .map(
                ({ period, base, unit, value }) =>
                  ({ period, base, unit, value }) as Reading,
              ),
            revisions: [],
          });
        }
        set(
          lines.length
            ? lines
            : [
                raw
                  ? "No new comparable readings detected."
                  : "This visit sets the starting point for future comparisons.",
              ],
        );
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        set(["Visit comparisons unavailable in this browser."]);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [data]);
  return (
    <div className="pad">
      <div className="kicker">Since your last visit</div>
      {message.map((m, j) => (
        <p key={j}>{m}</p>
      ))}
      <small>
        Only recent public readings are remembered on this device. A fresh
        retrieval alone does not count as news.
      </small>
      <button
        onClick={() => {
          try {
            localStorage.removeItem(key);
            set(["Visit history cleared."]);
          } catch {
            set(["Storage unavailable."]);
          }
        }}
      >
        Clear visit history
      </button>
    </div>
  );
}
export function Story({ packed }: { packed: Encoded[] }) {
  const data = useMemo(() => packed.map(decode), [packed]);
  const [c, w] = data;
  const overlap = c.history.flatMap((x) => {
    const other = at(w, x.period),
      a = annual(c, x),
      b = other ? annual(w, other) : null;
    return a === null || b === null ? [] : [{ p: x.period, a, b }];
  });
  const last = overlap.at(-1);
  return (
    <section className="life">
      <div className="tiles">
        <Visits data={data} />
        <div className="pad" id="revisions">
          <div className="kicker">Captured revisions</div>
          {data.every((s) => !s.revisions.length) && (
            <p>No paired releases available.</p>
          )}
          {data
            .filter((s) => s.revisions.length)
            .map(({ code, revisions }) => (
              <details key={code}>
                <summary>
                  {code.toUpperCase()} · {revisions.length} stored readings
                </summary>
                {revisions.map((r, i) => (
                  <div key={i}>
                    <b>
                      {period(code, r.period)} · {show(r.value)} {r.unit}
                    </b>
                    <Source x={r} />
                  </div>
                ))}
              </details>
            ))}
          <a href="/status">Review release history →</a>
        </div>
      </div>
      <details className="pad">
        <summary>Why can wholesale and household prices diverge?</summary>
        <p>
          {why.wpi}{" "}
          {last &&
            period("cpi", last.p) +
              " · CPI " +
              show(last.a) +
              "%, WPI " +
              show(last.b) +
              "% year on year. " +
              overlap.length +
              " overlapping months with annual changes."}{" "}
          Differences in baskets and timing rule out inferring causation from
          these figures. Earlier wholesale data include linked levels.
        </p>
        <a href="/indicators/wpi">Wholesale history</a> ·{" "}
        <a href="/indicators/cpi">Consumer history</a>
      </details>

      <div className="chips">
        <a href="/scenarios#salary">Is my salary keeping up?</a>
        <a href="/scenarios#lifestyle">What will my lifestyle cost?</a>
        <a href="/scenarios#two-futures">What if prices rise faster?</a>
        <a href="/scenarios#economy">Explore economic growth</a>
      </div>
    </section>
  );
}
