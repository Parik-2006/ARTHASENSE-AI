"use client";
import { useState } from "react";
import { download } from "@/components/research/math";
import { show, parse, years } from "./math";
type Setter = (s: string) => void;
export function Field({
  label,
  v,
  set,
  min = 0,
  max = 1e9,
  slider = false,
  step = 0.1,
}: {
  label: string;
  v: string;
  set: Setter;
  min?: number;
  max?: number;
  slider?: boolean;
  step?: number;
}) {
  const n = parse(v, min, max),
    bad = !Number.isFinite(n) || (step === 1 && !Number.isInteger(n));
  return (
    <div className="entry">
      <label>
        {label}
        <input
          autoComplete="off"
          type="number"
          step={step === 1 ? 1 : "any"}
          inputMode={min < 0 ? "text" : "decimal"}
          min={min}
          max={max}
          value={v}
          aria-invalid={bad}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {slider && (
        <input
          type="range"
          aria-label={label + " slider"}
          min={min}
          max={max}
          step={step}
          value={bad ? min : n}
          onChange={(e) => set(e.target.value)}
        />
      )}
      {bad && (
        <small role="alert">
          Enter {step === 1 ? "whole years" : "a number"} from {min} to{" "}
          {show(max)}
          {step !== 1 ? " with up to 6 decimals" : ""}.
        </small>
      )}
    </div>
  );
}
export const Rate = ({
  label,
  v,
  set,
}: {
  label: string;
  v: string;
  set: Setter;
}) => (
  <Field label={label + " (%)"} min={-50} max={50} v={v} set={set} slider />
);
export function Span({ v, set }: { v: string; set: Setter }) {
  return (
    <>
      <Field
        label="Duration in years"
        min={0}
        max={20}
        v={v}
        set={set}
        step={1}
        slider
      />
      <div className="chips">
        {[1, 3, 5, 10, 15, 20].map((x) => (
          <button
            key={x}
            aria-pressed={years(v) === x}
            onClick={() => set(String(x))}
          >
            {x}y
          </button>
        ))}
      </div>
    </>
  );
}
export function Figures({ list }: { list: [string, string][] }) {
  return (
    <dl className="figures">
      {list.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Paths({
  lines,
  index,
  select,
  fmt,
  caption = "Year",
  axis,
}: {
  lines: { label: string; vs: number[] }[];
  index: number;
  select: (i: number) => void;
  fmt: (v: number) => string;
  caption?: string;
  axis?: string[];
}) {
  const end = lines[0].vs.length - 1,
    all = lines.flatMap((l) => l.vs),
    min = Math.min(...all),
    max = Math.max(...all);
  const x = (i: number) => (end ? 14 + (572 * i) / end : 300),
    y = (v: number) =>
      max === min ? 99 : 174 - ((v - min) * 148) / (max - min);
  const coords = lines.map((l) => l.vs.map((v, i) => x(i) + "," + y(v)));
  return (
    <div className="paths">
      <div className="linekey">
        {lines.map((l, j) => (
          <div key={j}>
            <span>{l.label}</span>
            <strong>{fmt(l.vs[index])}</strong>
          </div>
        ))}
      </div>
      <svg
        viewBox="0 0 600 198"
        aria-hidden="true"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          select(
            Math.max(
              0,
              Math.min(
                end,
                Math.round(
                  ((((e.clientX - r.left) / r.width) * 600 - 14) * end) / 572,
                ),
              ),
            ),
          );
        }}
      >
        {[26, 100, 174].map((a) => (
          <path
            key={a}
            d={"M14 " + a + "H586"}
            stroke="currentColor"
            opacity=".18"
          />
        ))}
        {lines.length > 1 && (
          <polygon
            points={[...coords[0], ...coords[1].slice().reverse()].join(" ")}
            fill="#f0bd74"
            opacity=".18"
          />
        )}
        <path
          d={"M" + x(index) + " 10V188"}
          stroke="currentColor"
          opacity=".65"
          strokeDasharray="4 4"
        />
        {lines.map(({ vs }, j) => (
          <g key={j} color={["#83e2d3", "#ffca83", "#f5f2e7"][j]}>
            <polyline
              points={coords[j].join(" ")}
              fill="none"
              stroke="currentColor"
              strokeWidth={3}
              strokeDasharray={j === 2 ? "4 6" : j === 1 ? "9 4" : undefined}
            />
            <circle cx={x(index)} cy={y(vs[index])} r="5" fill="currentColor" />
          </g>
        ))}
      </svg>
      <div className="spread">
        <span>{axis?.[0] ?? "Today"}</span>
        <b>{axis?.[index] ?? caption + " " + index}</b>
        <span>{axis?.[end] ?? caption + " " + end}</span>
      </div>
      {end > 0 && (
        <input
          type="range"
          aria-label={"Inspect " + caption.toLowerCase()}
          aria-valuetext={axis?.[index] ?? caption + " " + index}
          min={0}
          max={end}
          value={index}
          onChange={(e) => select(+e.target.value)}
        />
      )}
      <details>
        <summary>Values by {caption.toLowerCase()}</summary>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>{caption}</th>
                {lines.map((l, j) => (
                  <th key={j}>{l.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lines[0].vs.map((_, i) => (
                <tr key={i}>
                  <th>{axis?.[i] ?? i}</th>
                  {lines.map((l, j) => (
                    <td key={j}>{fmt(l.vs[i])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
export function Export({
  name,
  rows,
  method,
  history = false,
}: {
  name: string;
  rows: object[];
  method: string;
  history?: boolean;
}) {
  return (
    <button
      className="solid"
      disabled={!rows.length}
      onClick={() =>
        download(
          name,
          rows.map((r) => ({
            scenario: name,
            classification: history
              ? "Historical comparison"
              : "Hypothetical illustration",
            method,
            reference: history ? "Stored periods" : "Year 0 = starting level",
            limitations: history
              ? "Latest vintage may include revisions"
              : "Smooth rates, excludes shocks and seasonality",
            ...r,
          })),
        )
      }
    >
      Download CSV
    </button>
  );
}
export function useTime() {
  const [duration, set] = useState("5"),
    [cursor, move] = useState<number | null>(null),
    n = years(duration),
    i = Math.min(cursor ?? n, n);
  return {
    n,
    i,
    move: (x: number) => move(x === n ? null : x),
    control: (
      <Span
        v={duration}
        set={(s) => {
          set(s);
          move((old) => (old === null || old > years(s) ? null : old));
        }}
      />
    ),
  };
}
