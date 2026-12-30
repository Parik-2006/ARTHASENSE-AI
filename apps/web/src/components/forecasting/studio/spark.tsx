import { useState } from "react";
import { monthLabel } from "@/lib/forecasting";
import { fmt } from "@/components/research/math";
import { monthNumber } from "@/lib/indicator";
import { type Dot } from "./rules";
export function Trace({
  data,
  target,
  marks = [],
  origin,
  caption = "Index points",
}: {
  data: Dot[];
  target: string;
  origin: string;
  marks?: { label: string; value: number }[];
  caption?: string;
}) {
  const [picked, pick] = useState<number | null>(null);
  const end = data.length - 1,
    i = Math.min(picked ?? end, end),
    values = [...data.map((r) => r.value), ...marks.map((r) => r.value)],
    low = Math.min(...values),
    high = Math.max(...values);
  const x = (t: string) =>
    45 +
    (486 * (monthNumber(t) - monthNumber(data[0].date))) /
      (monthNumber(target) - monthNumber(data[0].date) || 1);
  const y = (v: number) => 164 - (124 * (v - low)) / (high - low || 1);
  const colors = ["#f8c880", "#a2caff", "#94f4cc"];
  const date = (d: string) => monthLabel(d);
  return (
    <div className="trace">
      <div className="fline">
        <b>{caption}</b>
        <span>
          {date(data[i].date)} · {fmt(data[i].value)}
        </span>
      </div>
      <svg
        viewBox="0 0 570 210"
        role="img"
        aria-label={
          "History through " +
          date(origin) +
          (marks.length
            ? " · " + marks.map((r) => r.label + " " + fmt(r.value)).join(", ")
            : " · later values hidden")
        }
        onPointerDown={(e) => {
          const b = e.currentTarget.getBoundingClientRect(),
            px = (570 * (e.clientX - b.left)) / b.width;
          pick(
            data.reduce(
              (a, r, j) =>
                Math.abs(x(r.date) - px) < Math.abs(x(data[a].date) - px)
                  ? j
                  : a,
              0,
            ),
          );
        }}
      >
        {[40, 102, 164].map((h) => (
          <path
            key={h}
            d={"M35," + h + "H539"}
            stroke="#ffffff38"
            strokeDasharray="4 5"
          />
        ))}
        <path
          d={"M" + x(origin) + " 16v158"}
          stroke="#ffda94"
          strokeDasharray="4 4"
        />
        <text
          fill="#ffda94"
          x={x(origin) - 6}
          y={20}
          fontSize={18}
          textAnchor="end"
        >
          Cutoff
        </text>
        <path
          fill="none"
          stroke="#8cead5"
          strokeWidth="3"
          d={data
            .map(
              (r, j) =>
                (j && monthNumber(r.date) - monthNumber(data[j - 1].date) === 1
                  ? "L"
                  : "M") +
                x(r.date) +
                "," +
                y(r.value),
            )
            .join(" ")}
        />
        {data.map((r, j) => (
          <circle
            key={r.date}
            cx={x(r.date)}
            cy={y(r.value)}
            r={j === i ? 6 : 2.5}
            fill={j === i ? "white" : "#8cead5"}
          />
        ))}
        {marks.length ? (
          marks.map((m, j) => (
            <g key={m.label}>
              <path
                stroke={colors[j]}
                strokeWidth="2"
                strokeDasharray="5 3"
                d={
                  "M" +
                  x(origin) +
                  "," +
                  y(data[end].value) +
                  "L531," +
                  y(m.value)
                }
              />
              <circle cx="531" cy={y(m.value)} fill={colors[j]} r="6" />
            </g>
          ))
        ) : (
          <text
            fill="#ffda94"
            x="531"
            y="105"
            fontSize="26"
            textAnchor="middle"
          >
            ?
          </text>
        )}
        <text fill="white" x="22" y="200" fontSize="18">
          {date(data[0].date)}
        </text>
        <text fill="white" x="548" y="200" fontSize="18" textAnchor="end">
          {date(target)}
        </text>
      </svg>
      <input
        type="range"
        aria-label="Inspect past readings"
        min={0}
        max={end}
        value={i}
        aria-valuetext={date(data[i].date) + " " + data[i].value}
        onChange={(e) => pick(+e.target.value)}
      />
      <div className="fline">
        {marks.map((m, j) => (
          <span style={{ color: colors[j] }} key={m.label}>
            {m.label} {fmt(m.value)}
          </span>
        ))}
      </div>
      <details>
        <summary>History table</summary>
        <table>
          <tbody>
            {data.map((r) => (
              <tr key={r.date}>
                <th>{date(r.date)}</th>
                <td>{fmt(r.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
