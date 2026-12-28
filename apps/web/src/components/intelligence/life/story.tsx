"use client";
import { decode, type Encoded } from "./pack";
import { useMemo, useEffect, useState } from "react";
import { shift } from "@/components/research/math";
import {
  at,
  annual,
  labels,
  show,
  period,
  update,
  type Reading,
  type Series,
} from "./math";
import { Paths } from "./controls";
import { Travel } from "./travel";
const why = {
  cpi: "When a basket costs more, a fixed sum buys less. Your spending mix may differ from the national basket.",
  wpi: "Wholesale prices cover goods before retail. Services, margins and taxes can make consumer prices move differently.",
  iip: "This tracks industrial output. The wider economy also includes farming and services.",
  gdp: "Real GDP measures output after adjusting for prices. Different sectors can grow at different rates.",
};
const topics = {
  cpi: "Your money",
  wpi: "Before retail",
  iip: "Industries",
  gdp: "The economy",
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
function Lead({ s }: { s: Series }) {
  const { history, code } = s,
    list = history.slice(code === "gdp" ? -8 : -24);
  const [i, move] = useState(list.length - 1);
  const r = list[i];
  if (!r)
    return (
      <p role="alert">
        No verified {code.toUpperCase()} reading.{" "}
        <a href="/status">Check data availability</a>
      </p>
    );
  const y = annual(s, r),
    prev = at(s, shift(r.period, -12));
  const prior = at(s, shift(r.period, code === "gdp" ? -3 : -1));
  const previousRate = prior ? annual(s, prior) : null;
  return (
    <div className="story">
      <div>
        <div className="kicker">
          {code.toUpperCase()} · {period(code, r.period)} ·{" "}
          {i === list.length - 1 ? "Latest stored" : "Historical"}
        </div>
        <h2>
          {labels[code]}{" "}
          {y === null
            ? "in focus"
            : y === 0
              ? "held steady"
              : (y > 0 ? "rose " : "fell ") + show(Math.abs(y)) + "%"}
        </h2>
        <p>
          {y !== null
            ? "Compared with " + period(code, prev!.period) + ". "
            : "A matching year-ago value is unavailable. "}
          {why[code]}
        </p>
        <div className="chips">
          <a
            className="solid"
            href={code === "gdp" ? "#gdp-analysis" : "/indicators/" + code}
          >
            Explore {code.toUpperCase()} →
          </a>
          <a href="#travel">Travel through time ↓</a>
        </div>
        <details>
          <summary>See the numbers</summary>
          <p>
            {show(r.value)} {r.unit}.{" "}
            {y !== null &&
              "Annual change = (" +
                show(r.value, 5) +
                " / " +
                show(prev!.value, 5) +
                " − 1) × 100."}
          </p>
          {prior && previousRate !== null && y !== null && (
            <p>
              Year-on-year change in {period(code, prior.period)} was{" "}
              {show(previousRate)}%. The annual rate moved by{" "}
              {show(y - previousRate)} percentage points.{" "}
              {y > 0 &&
                y < previousRate &&
                "The level still rose year on year, at a slower pace."}
            </p>
          )}
          <Source x={r} />
        </details>
      </div>
      <div>
        <Paths
          lines={[
            {
              label: labels[code] + " · " + r.unit,
              vs: list.map((x) => x.value),
            },
          ]}
          index={i}
          select={move}
          fmt={(v) => show(v)}
          caption="Period"
          axis={list.map((x) => period(code, x.period))}
        />
        <small>
          {r.published
            ? "Published " + r.published.slice(0, 10)
            : "Release date unavailable"}{" "}
          · {r.kind} · Drag to inspect
        </small>
      </div>
    </div>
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
  const [code, pick] = useState(
    data.find((x) => x.history.length)?.code ?? "cpi",
  );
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
      <div className="chips navs">
        {data.map((s) => (
          <button
            key={s.code}
            aria-pressed={code === s.code}
            onClick={() => pick(s.code)}
          >
            {topics[s.code]}
          </button>
        ))}
        <a href="#revisions">Revisions ↓</a>
        <a href="#gdp-analysis">GDP & sectors ↓</a>
      </div>
      <Lead key={code} s={data.find((s) => s.code === code)!} />
      <h2>The 30-second briefing</h2>
      <div className="news">
        {data.map((s) => {
          const x = s.history.at(-1),
            a = x ? annual(s, x) : null;
          return (
            <button
              key={s.code}
              onClick={() => {
                pick(s.code);
                document.querySelector(".life")?.scrollIntoView();
              }}
            >
              <b>{labels[s.code]} ↗</b>
              <strong>{a === null ? "—" : show(a) + "%"}</strong>
              <span>
                {x
                  ? period(s.code, x.period) + " · year on year"
                  : "Unavailable"}
              </span>
            </button>
          );
        })}
      </div>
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
      <Travel data={data} />
      <div className="chips">
        <a href="/scenarios#salary">Is my salary keeping up?</a>
        <a href="/scenarios#lifestyle">What will my lifestyle cost?</a>
        <a href="/scenarios#two-futures">What if prices rise faster?</a>
        <a href="/scenarios#economy">Explore economic growth</a>
      </div>
    </section>
  );
}
