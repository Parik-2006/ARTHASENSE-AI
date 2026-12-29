"use client";
import { displayName, indiaStamp, seriesStyle } from "@/lib/presentation";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { codes, fmt } from "./math";

// Next schedules search-param updates as transitions. A second input or a
// download can arrive before that render. Read one synchronous URL snapshot
// for every control and export, including history traversal.
const choiceEvent = "arthasense:choice";
function subscribeChoice(refresh: () => void) {
  window.addEventListener(choiceEvent, refresh);
  window.addEventListener("popstate", refresh);
  return () => {
    window.removeEventListener(choiceEvent, refresh);
    window.removeEventListener("popstate", refresh);
  };
}
function currentSearch() {
  return window.location.search;
}

export function useChoice() {
  const params = useSearchParams();
  const search = useSyncExternalStore(subscribeChoice, currentSearch, () =>
    params.toString(),
  );
  const q = new URLSearchParams(search);
  return {
    q,
    change: (values: Record<string, string>) => {
      const next = new URLSearchParams(window.location.search);
      next.delete("amount");
      for (const [key, value] of Object.entries(values)) {
        if (
          value ||
          key.startsWith("rate_") ||
          ["baseline", "a", "b", "years"].includes(key)
        )
          next.set(key, value);
        else next.delete(key);
      }
      window.history.pushState(null, "", "?" + next.toString());
      window.dispatchEvent(new Event(choiceEvent));
    },
  };
}
export function Links({
  code,
  model,
  horizon,
}: {
  code: string;
  model?: string;
  horizon?: number;
}) {
  const context =
    "?indicator=" +
    code +
    (model ? "&model=" + encodeURIComponent(model) : "") +
    (horizon ? "&horizon=" + horizon : "");
  return (
    <nav
      aria-label="Related research"
      className="my-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-accent underline"
    >
      <Link href={"/indicators/" + code}>Observations</Link>
      <Link href={"/forecasting/" + code + context + "&view=research"}>
        Forecast Explorer
      </Link>
      <Link href={"/report-card" + context}>Report Card</Link>
      <Link href={"/methodology" + context}>Methodology</Link>
      <Link href={"/scenarios?indicator=" + code}>Scenarios</Link>
      <Link href={"/status?indicator=" + code + "#archive"}>
        Data downloads
      </Link>
      {code === "gdp" && (
        <Link href="/intelligence#gdp-analysis">GDP Intelligence</Link>
      )}
    </nav>
  );
}
export function Tabs({ code, path }: { code: string; path: string }) {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="Choose indicator">
      {codes.map((c) => (
        <Link
          key={c}
          aria-current={c === code ? "page" : undefined}
          className="rounded border border-rule px-4 py-2 font-semibold aria-current:bg-accent aria-current:text-accent-ink"
          href={
            path + "?indicator=" + c + (path === "/status" ? "#archive" : "")
          }
        >
          {c.toUpperCase()}
        </Link>
      ))}
    </nav>
  );
}
export function Box({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 space-y-4 rounded-lg border border-rule bg-surface p-4 sm:p-6">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
export function Table({
  heads,
  rows,
}: {
  heads: string[];
  rows: ReactNode[][];
}) {
  const [page, setPage] = useState(0);
  const size = 24;
  const pages = Math.ceil(rows.length / size);
  const current = Math.min(page, Math.max(0, pages - 1));
  return (
    <>
      {pages > 1 && (
        <div className="controls">
          <button disabled={current === 0} onClick={() => setPage(current - 1)}>
            Previous rows
          </button>
          <span aria-live="polite">
            Page {current + 1} / {pages} · {rows.length} rows
          </span>
          <button
            disabled={current + 1 >= pages}
            onClick={() => setPage(current + 1)}
          >
            Next rows
          </button>
        </div>
      )}
      <div
        key={current}
        tabIndex={0}
        aria-label={heads.join(", ")}
        role="region"
        className="max-h-96 overflow-auto"
      >
        <table className="w-full whitespace-nowrap text-left text-sm tabular-nums">
          <thead className="sticky top-0 bg-surface text-ink-muted">
            <tr>
              {heads.map((h) => (
                <th key={h} className="p-2">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(current * size, (current + 1) * size).map((r, i) => (
              <tr key={i} className="border-t border-rule">
                {r.map((x, j) => (
                  <td key={j} className="p-2">
                    {typeof x === "string" && /^\d{4}-\d{2}-\d{2}T/.test(x) ? (
                      <time dateTime={x} title={x}>
                        {indiaStamp(x)}
                      </time>
                    ) : (
                      (x ?? "—")
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p>No matching records.</p>}
      </div>
    </>
  );
}
export function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <label>
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((x) => (
          <option key={x} value={x}>
            {label === "Model" || label === "Evaluation suite"
              ? displayName(x)
              : x}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Plot({
  dates,
  series,
  label,
}: {
  dates: string[];
  series: Record<string, (number | null)[]>;
  label: string;
}) {
  const [hidden, set] = useState<string[]>([]),
    [at, focus] = useState(-1);
  const lines = Object.entries(series),
    active = lines.filter(([k]) => !hidden.includes(k));
  const values = active.flatMap(([, v]) =>
    v.filter((x): x is number => x != null && Number.isFinite(x)),
  );
  const min = Math.min(...values),
    max = Math.max(...values),
    x = (i: number) => 12 + (576 * i) / Math.max(1, dates.length - 1),
    y = (v: number) => 180 - (160 * (v - min)) / (max - min || 1);
  const idx = at < 0 || at >= dates.length ? dates.length - 1 : at;
  return (
    <figure className="space-y-2">
      <figcaption>{label}</figcaption>
      <div className="flex flex-wrap gap-3">
        {lines.map(([k], i) => (
          <label key={k} style={{ color: seriesStyle(k, i).color }}>
            <input
              type="checkbox"
              checked={!hidden.includes(k)}
              onChange={() =>
                set(
                  hidden.includes(k)
                    ? hidden.filter((h) => h !== k)
                    : [...hidden, k],
                )
              }
            />{" "}
            <span
              aria-hidden="true"
              className="chart-key"
              style={{
                borderTopStyle: seriesStyle(k, i).dash ? "dashed" : "solid",
              }}
            />{" "}
            {k}
          </label>
        ))}
      </div>
      {values.length > 0 ? (
        <>
          <div className="flex justify-between text-xs text-ink-muted">
            <span>Low {fmt(min)}</span>
            <span>High {fmt(max)}</span>
          </div>
          <svg
            aria-label={label}
            role="img"
            viewBox="0 0 600 200"
            className="w-full bg-bg"
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              focus(
                Math.max(
                  0,
                  Math.min(
                    dates.length - 1,
                    Math.round(
                      ((((e.clientX - r.left) / r.width) * 600 - 12) / 576) *
                        (dates.length - 1),
                    ),
                  ),
                ),
              );
            }}
          >
            {[20, 100, 180].map((n) => (
              <path key={n} d={"M12 " + n + "H588"} stroke="var(--grid)" />
            ))}
            {lines.map(([k, v], j) =>
              hidden.includes(k) ? null : (
                <g key={k} fill={seriesStyle(k, j).color}>
                  <path
                    d={v
                      .map((z, i) =>
                        z == null
                          ? ""
                          : (v[i - 1] == null ? "M" : "L") + x(i) + " " + y(z),
                      )
                      .join(" ")}
                    stroke={seriesStyle(k, j).color}
                    strokeDasharray={seriesStyle(k, j).dash}
                    strokeWidth="2.4"
                    fill="none"
                  />
                  {v.map((z, i) =>
                    z == null ? null : (
                      <circle
                        key={i}
                        cx={x(i)}
                        cy={y(z)}
                        r={i === idx ? 5 : 2}
                      />
                    ),
                  )}
                </g>
              ),
            )}
            <path
              d={"M" + x(idx) + " 6V194"}
              stroke="var(--ink)"
              strokeDasharray="3 4"
            />
          </svg>
          <div className="flex justify-between text-xs">
            <span>{dates[0]}</span>
            <span>{dates.at(-1)}</span>
          </div>
          <input
            className="w-full"
            aria-label="Inspect period"
            type="range"
            min={0}
            max={dates.length - 1}
            value={idx}
            onChange={(e) => focus(+e.target.value)}
          />
          <p className="tabular-nums">
            <strong>{dates[idx]}</strong> ·{" "}
            {active.map(([k, v]) => k + " " + fmt(v[idx])).join(" · ")}
          </p>
        </>
      ) : (
        <p>Select a series with available values.</p>
      )}
    </figure>
  );
}
