import { useRef, useState } from "react";
import { monthNumber } from "@/lib/indicator";
import { at, annual, show, type Reading } from "../life/math";
import { shift } from "@/components/research/math";
import { date, pct, rate, previous, step, measures, type Book } from "./model";

export function Evidence({ s, x }: { s: Book; x: Reading }) {
  const o = s.originals[x.period],
    p = at(s, shift(x.period, -12)),
    calc = annual(s, x);
  return (
    <div className="econEvidence">
      <b>
        {date(s.code, x.period)} · {x.value} {x.unit}
      </b>
      <p>
        {x.kind} · Reference year {x.base} ·{" "}
        {x.classification ?? "Status unknown"}
      </p>
      {o && (
        <p>
          Original {o[0]} (base {o[1]}) {o[2] && "÷ linking factor " + o[2]}
        </p>
      )}
      <p>
        Published rate {pct(s.rates[x.period] ?? null)} · Calculated{" "}
        {p && calc !== null
          ? "(" + x.value + " ÷ " + p.value + " − 1) × 100 = " + calc + "%"
          : "rate unavailable without a compatible year-earlier level."}
      </p>
      <a href={x.source}>Source release</a> ·{" "}
      {x.published ? x.published.slice(0, 10) : "Publication date unavailable"}{" "}
      · {x.release}
    </div>
  );
}

type Props = {
  s: Book;
  list: Reading[];
  level: boolean;
  index: number;
  select: (i: number) => void;
  history?: boolean;
};
export function Chart({ s, list, level, index, select, history }: Props) {
  const k = s.code,
    quarter = k === "gdp",
    unit = level ? (quarter ? "₹ crore" : "index points") : "%",
    label = level ? (quarter ? "Real GDP" : "Index value") : measures[k];
  const [expanded, expand] = useState(false),
    [table, open] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const value = (x?: Reading) => (level ? (x?.value ?? null) : rate(s, x));
  const vals = list.map(value),
    valid = vals.filter((x) => x !== null);
  const last = list.length - 1,
    i = index < 0 || index > last ? last : index,
    x = list[i],
    v = vals[i];
  if (!x || !valid.length)
    return <p>No comparable {label.toLowerCase()} readings for this range.</p>;
  const prior = value(previous(s, x)),
    diff = v !== null && prior !== null ? v - prior : null;
  const lo = Math.min(...valid),
    hi = Math.max(...valid),
    pad = (hi - lo) * 0.12 || 1;
  const n = list.map((o) => monthNumber(o.period)),
    pos = (j: number) => (last ? (100 * (n[j] - n[0])) / (n[last] - n[0]) : 50);
  const y = (v: number) => (100 * (hi + pad - v)) / (hi - lo + 2 * pad);
  const path = vals
    .map((v, j) =>
      v === null
        ? ""
        : (j && vals[j - 1] !== null && n[j] - n[j - 1] === step(k)
            ? "L"
            : "M") +
          pos(j) +
          " " +
          y(v),
    )
    .join(" ");
  const fmt = (v: number | null) =>
    v === null ? "Unavailable" : show(v) + (level ? " " + unit : "%");
  const tick = (v: number) =>
    quarter && level
      ? show(v / 100000, 3) + "L"
      : show(v, Math.abs(hi - lo) < 0.1 ? 4 : 2);
  const reset = () => select(-1);
  return (
    <div className="econGraph" ref={ref}>
      <div className="econLine">
        <b>
          {label} ({unit})
        </b>
        <button
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen().catch(() => {})
              : ref.current
                  ?.requestFullscreen?.()
                  .catch(() => expand(!expanded)) || expand(!expanded)
          }
          aria-label="Expand chart"
        >
          ⛶ Expand
        </button>
      </div>
      <div className={"econPlot" + (expanded ? " tall" : "")}>
        {[0, 1, 2, 3, 4].map((t) => (
          <div key={t} style={{ top: t * 25 + "%" }}>
            <span>{tick(hi + pad - (t * (hi - lo + 2 * pad)) / 4)}</span>
          </div>
        ))}
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {history && (
            <rect width="100" height="100" fill="currentColor" opacity=".05" />
          )}
          <path
            d={path}
            stroke="currentColor"
            fill="none"
            strokeWidth="2.6"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {v !== null && <i style={{ left: pos(i) + "%", top: y(v) + "%" }} />}
        <input
          type="range"
          aria-label={"Inspect " + k.toUpperCase() + " " + label}
          min="0"
          max={last}
          value={i}
          aria-valuetext={date(k, x.period) + " " + fmt(v)}
          onChange={(e) => select(+e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") reset();
          }}
          onPointerMove={(e) => {
            if (e.pointerType === "mouse" && !e.buttons) {
              const r = e.currentTarget.getBoundingClientRect(),
                p = (100 * (e.clientX - r.left)) / r.width;
              const j = n.reduce(
                (best, _, j) =>
                  Math.abs(pos(j) - p) < Math.abs(pos(best) - p) ? j : best,
                0,
              );
              if (j !== i) select(j);
            }
          }}
        />
      </div>
      <div className="econAxis">
        <span>{last > 0 && date(k, list[0].period)}</span>
        <span>{date(k, list[last].period)}</span>
      </div>
      <div className="econRead">
        <b>
          {i === last
            ? history
              ? "End"
              : "Latest"
            : i === 0
              ? "Start"
              : date(k, x.period)}{" "}
          · {fmt(v)}
        </b>{" "}
        {prior !== null && <> · Previous {fmt(prior)}</>}{" "}
        {diff !== null && (
          <>
            {" "}
            · {diff > 0 ? "+" : ""}
            {show(diff)} {level ? unit : "percentage points"}
          </>
        )}
        <button aria-disabled={i === last} onClick={reset}>
          {history ? "Return to end" : "Latest reading"}
        </button>
      </div>
      <small>
        Drag or use arrow keys · {k === "wpi" ? "OEA via MoSPI" : "MoSPI"} ·{" "}
        {history ? x.kind : "Current series"}
        {level && quarter ? " · L = lakh" : ""}
      </small>
      <details onToggle={(e) => open(e.currentTarget.open)}>
        <summary>Values table</summary>
        {table && (
          <table>
            <caption>
              {label} · {unit}
            </caption>
            <tbody>
              {list.map((o, j) => (
                <tr key={o.period}>
                  <th scope="row">{date(k, o.period)}</th>
                  <td>{fmt(vals[j])}</td>
                  <td>
                    {level
                      ? o.kind
                      : s.rates[o.period] != null
                        ? "Published"
                        : vals[j] !== null
                          ? "Calculated"
                          : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </details>
      {!history && (
        <details>
          <summary>View calculations and sources</summary>
          <p>
            One percentage point is the difference between 4% and 5%. We use the
            published annual rate when it matches the release. Changes
            calculated from published levels can differ.
          </p>
          <Evidence s={s} x={x} />
        </details>
      )}
    </div>
  );
}
