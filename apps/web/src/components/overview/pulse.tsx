"use client";
import { useId, useRef, useState } from "react";
import Link from "next/link";
import { TourButton } from "@/components/guide/tour";
import { useRouter } from "next/navigation";
import { pathFor, VIEW_NAME, type ViewKey } from "@/lib/indicator-view";
import {
  compareRate,
  explanation,
  readingDate,
  subjects,
  meanings,
  num,
  pct,
  period,
  points,
  step,
  trend,
  type Series,
  type Dot,
} from "./pulse-data";

export function Switch({
  value,
  select,
  keys,
  label,
}: {
  value: ViewKey;
  select: (k: ViewKey) => void;
  keys: ViewKey[];
  label: string;
}) {
  return (
    <div className="switch" role="group" aria-label={label}>
      {keys.map((k) => (
        <button key={k} aria-pressed={value === k} onClick={() => select(k)}>
          {k.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

function Curve({
  s,
  peer,
  data,
  level,
}: {
  s: Series;
  peer?: Series;
  data: Dot[];
  level: boolean;
}) {
  const [cursor, inspect] = useState<number | null>(null);
  const chart = useRef<SVGSVGElement>(null);
  const gradient = useId();
  const last = data.at(-1)!;
  const active = data[cursor ?? -1] ?? last;
  const values = data.flatMap((d) =>
    d.second == null ? [d.v] : [d.v, d.second],
  );
  const low = Math.min(...values),
    high = Math.max(...values),
    span = high - low || 1;
  const x = (n: number) =>
    6 + (482 * (n - data[0].n)) / (last.n - data[0].n || 1);
  const y = (v: number) => 16 + (146 * (high - v)) / span;
  const path = trend(data, step(s.key), x, (d) => y(d.v));
  const continuous = last.n - data[0].n === step(s.key) * (data.length - 1);
  const value = (d: Dot) =>
    level
      ? s.key === "gdp"
        ? "₹" + num(d.v) + " crore"
        : num(d.v) + " points"
      : pct(d.v);
  function pick(clientX: number) {
    const box = chart.current!.getBoundingClientRect();
    const p = ((clientX - box.left) * 500) / box.width;
    inspect(
      data.reduce(
        (best, d, i) =>
          Math.abs(x(d.n) - p) < Math.abs(x(data[best].n) - p) ? i : best,
        0,
      ),
    );
  }
  const c = compareRate(s, active.n);
  const prior = s.rows.find((r) => r.n === active.n - step(s.key));
  return (
    <div className="curve">
      <div className="plot-frame">
        <div className="axis">
          {[0, 1, 2, 3].map((i) => (
            <span key={i}>
              {num(
                (high - (i * span) / 3) /
                  (level && s.key === "gdp" ? 100000 : 1),
              )}
              {level ? "" : "%"}
            </span>
          ))}
        </div>
        <svg
          role="img"
          aria-label={
            (level
              ? VIEW_NAME[s.key].full + " level"
              : meanings[s.key] + " year-on-year percent") +
            " by period. Inspect values with the slider below."
          }
          ref={chart}
          viewBox="0 0 500 178"
          preserveAspectRatio="none"
          onPointerDown={(e) => pick(e.clientX)}
          onPointerMove={(e) => {
            if (e.pointerType === "mouse" || e.buttons) pick(e.clientX);
          }}
        >
          <defs>
            <linearGradient id={gradient} x2="0" y2="1">
              <stop stopColor="currentColor" stopOpacity=".35" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3].map((i) => (
            <path
              key={i}
              d={"M0 " + (16 + (i * 146) / 3) + "H500"}
              stroke="currentColor"
              opacity=".22"
              strokeDasharray="3 4"
            />
          ))}
          {continuous && !peer && (
            <path
              d={path + " L" + x(last.n) + ",175 L6,175 Z"}
              fill={"url(#" + gradient + ")"}
            />
          )}
          <path
            d={path}
            stroke="currentColor"
            strokeWidth="2.6"
            fill="none"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          {peer && (
            <path
              d={trend(data, 1, x, (d) => y(d.second!))}
              stroke="var(--gold)"
              strokeWidth="2.2"
              fill="none"
              strokeDasharray="6 4"
              vectorEffect="non-scaling-stroke"
            />
          )}
          {data.map((d, i) => (
            <g key={d.n}>
              <circle
                cx={x(d.n)}
                cy={y(d.v)}
                r={i === data.length - 1 ? 4 : 2.3}
                fill="currentColor"
              />
              {d.second != null && (
                <circle
                  cx={x(d.n)}
                  cy={y(d.second)}
                  r="2.5"
                  fill="var(--gold)"
                />
              )}
            </g>
          ))}
          <path
            stroke="var(--gold)"
            strokeDasharray="4 3"
            d={"M" + x(active.n) + " 0V175"}
          />
          <circle
            cx={x(active.n)}
            cy={y(active.v)}
            r="5"
            stroke="var(--gold)"
            strokeWidth="2"
            fill="#103e3b"
          />
        </svg>
      </div>
      <div className="ticks">
        <span>{period(s.key, data[0].n)}</span>
        {data.length > 4 && (
          <span>{period(s.key, data[Math.floor(data.length / 2)].n)}</span>
        )}
        {data.length > 1 && <span>{period(s.key, last.n)}</span>}
      </div>
      <input
        type="range"
        aria-label="Inspect historical observation"
        min="0"
        max={data.length - 1}
        value={cursor ?? data.length - 1}
        aria-valuetext={period(s.key, active.n) + " " + value(active)}
        onChange={(e) => inspect(+e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") inspect(null);
        }}
      />
      <div className="reading">
        <output>
          {active === last && !peer ? (
            level ? (
              "Latest reading"
            ) : (
              "Compared with a year ago"
            )
          ) : (
            <>
              {active === last
                ? peer
                  ? "Latest shared"
                  : "Latest reading"
                : "Selected"}{" "}
              · {readingDate(s.key, active.n)} · {s.key.toUpperCase()}{" "}
              {value(active)}
            </>
          )}{" "}
          {active.second != null &&
            " / " + peer!.key.toUpperCase() + " " + pct(active.second)}
          <small>
            {level
              ? s.key === "gdp"
                ? "Official · axis in ₹ lakh crore"
                : "Official · base " + s.base + " = 100"
              : (s.rows.find((r) => r.n === active.n)?.calculated ??
                  s.calculated)
                ? "Calculated by ArthaSense"
                : "Official annual change"}
            {level && prior?.level != null
              ? " · Prior " + num(prior.level)
              : !level && c
                ? " · " +
                  pct(c.previous) +
                  " in " +
                  readingDate(s.key, active.n - step(s.key))
                : ""}
          </small>
        </output>
        <button onClick={() => inspect(null)}>Latest ↗</button>
      </div>
    </div>
  );
}

function Explorer({ s, series }: { s: Series; series: Series[] }) {
  const router = useRouter();
  const [level, setLevel] = useState(false),
    [range, setRange] = useState(0),
    [other, setOther] = useState("");
  const peer = series.find((r) => r.key === other);
  const all = points(s, level, peer),
    last =
      !peer && !level && s.rows.at(-1)?.rate == null ? undefined : all.at(-1);
  const ranges = [12, 36, 60, 120].filter(
    (m) => last && last.n - all[0].n + step(s.key) >= m,
  );
  const data = range && last ? all.filter((p) => p.n > last.n - range) : all;
  const metric = level
    ? s.key === "gdp"
      ? "Real GDP · ₹ crore"
      : "Index points"
    : meanings[s.key] + " · annual";
  return (
    <>
      <div className="pulse-line" aria-live="polite" aria-atomic="true">
        <div>
          <div className="pulse-name">{VIEW_NAME[s.key].full}</div>
          <p className="pulse-meaning">{explanation(s.key, level)}</p>
          {last && <strong>{level ? num(last.v) : pct(last.v)}</strong>}{" "}
          <span>
            {metric}
            {peer ? " · common dates" : ""}
          </span>
        </div>
      </div>
      <div className="pulse-tools">
        <span>{last && readingDate(s.key, last.n)}</span>
        <details>
          <summary>Chart options</summary>
          <div className="pulse-options">
            <select
              aria-label="Pulse measure"
              value={level ? "level" : "rate"}
              onChange={(e) => {
                setLevel(e.target.value === "level");
                setRange(0);
                setOther("");
              }}
            >
              <option value="rate">Annual change (%)</option>
              <option value="level">
                {s.key === "gdp" ? "Real GDP" : "Index value"}
              </option>
            </select>
            <div role="group" aria-label="Pulse history range">
              {[...ranges, 0].map((m) => (
                <button
                  key={m}
                  aria-pressed={range === m}
                  onClick={() => setRange(m)}
                >
                  {m ? m / 12 + "Y" : "All"}
                </button>
              ))}
            </div>
            {!level && s.key !== "gdp" ? (
              <select
                aria-label="Compare monthly rates"
                value={other}
                onChange={(e) => {
                  setOther(e.target.value);
                  setRange(0);
                }}
              >
                <option value="">Compare +</option>
                {series
                  .filter((x) => x.key !== s.key && x.key !== "gdp")
                  .map((x) => (
                    <option key={x.key} value={x.key}>
                      vs {x.key.toUpperCase()}
                    </option>
                  ))}
              </select>
            ) : (
              <span>
                {level ? "Current base " + s.base : "Quarterly · real terms"}
              </span>
            )}
          </div>
        </details>
      </div>
      {last ? (
        <Curve
          key={other + range + level}
          data={data}
          s={s}
          peer={peer}
          level={level}
        />
      ) : (
        <p className="no-plot" role="status">
          {s.failed || !s.rows.length ? (
            <>
              {s.failed ? "Series unavailable." : "No compatible observations."}{" "}
              <button className="underline" onClick={() => router.refresh()}>
                Retry
              </button>
            </>
          ) : (
            "No compatible observations. Try another measure or series."
          )}
        </p>
      )}
      <details className="point-table">
        <summary>Source and data table</summary>
        <div className="pulse-credit">
          {s.source} · {s.base ? "base " + s.base : "base unavailable"}
          {peer && (
            <>
              {" "}
              · dashed {peer.key.toUpperCase()} (
              {peer.calculated ? "calculated" : "published where available"},{" "}
              {peer.source}). Common months only. Releases may differ.
            </>
          )}
        </div>
        <p>
          {level
            ? "Levels use only the current base."
            : "Annual change compares each period with the same period a year earlier."}{" "}
          GDP is quarterly. Open the{" "}
          <Link prefetch={false} href="/intelligence/history#compare">
            quarterly comparison
          </Link>{" "}
          to align it with monthly series. Only available ranges are shown. Gaps
          are not interpolated.
        </p>
        <table>
          <thead>
            <tr>
              <th>Period</th>
              <th>
                {s.key.toUpperCase()}{" "}
                {level ? (s.key === "gdp" ? "₹ crore" : "points") : "Annual %"}
              </th>
              {peer && <th>{peer.key.toUpperCase()} Annual %</th>}
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.n}>
                <td>{period(s.key, d.n)}</td>
                <td>
                  {num(d.v)}
                  {!level && s.rows.find((row) => row.n === d.n)?.calculated
                    ? " (calculated)"
                    : ""}
                </td>
                {d.second != null && <td>{num(d.second)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
export function Pulse({ series }: { series: Series[] }) {
  const [key, choose] = useState<ViewKey>(
    () => series.find((x) => points(x, false).length)?.key ?? "gdp",
  );
  const s = series.find((x) => x.key === key) ?? series[0];
  const row = s.rows.at(-1),
    last = row?.rate == null ? null : { v: row.rate, n: row.n };

  return (
    <>
      <div className="hero-summary">
        <div className="narrative" aria-live="polite">
          {last ? (
            <>
              In {readingDate(key, last.n)},{" "}
              {key === "gdp"
                ? "India’s real output"
                : subjects[key].toLowerCase()}{" "}
              {key === "cpi" || key === "wpi" ? "were" : "was"}{" "}
              {last.v === 0
                ? "unchanged"
                : pct(Math.abs(last.v)) +
                  (last.v > 0 ? " higher" : " lower")}{" "}
              compared with a year earlier.
              {s.calculated ? " Calculated from levels." : ""}
            </>
          ) : (
            "No verified annual change available for " + key.toUpperCase() + "."
          )}
        </div>
        <div className="hero-actions">
          <a className="action" href="#indicators">
            Explore the economy ↓
          </a>
          <Link prefetch={false} href={"/forecasting/" + key}>
            Explore forecasts ↗
          </Link>
          <TourButton>Take a tour</TourButton>
        </div>
      </div>
      <div
        className="instrument"
        data-tour="pulse-chart"
        aria-label="Economic Pulse"
        role="region"
      >
        <Switch
          value={key}
          select={choose}
          keys={series.map((x) => x.key)}
          label="Pulse indicator"
        />
        {s.delayed && (
          <small>Release check incomplete · readings may be stale</small>
        )}
        <Explorer key={key} s={s} series={series} />
        <div className="chart-links">
          <Link className="origin-link" prefetch={false} href={pathFor(key)}>
            Detailed {key.toUpperCase()} data →
          </Link>
          <Link
            prefetch={false}
            className="origin-link"
            href={"/status?indicator=" + key + "#archive"}
          >
            {key === "wpi" ? "OEA via MoSPI" : "MoSPI · NSO"} · Source &
            revisions ↗
          </Link>
        </div>
      </div>
    </>
  );
}
