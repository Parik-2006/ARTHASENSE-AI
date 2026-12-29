import { useState } from "react";
import { SeriesChart } from "@/components/indicators/series-chart";
import { period, show, grow, cash } from "@/components/intelligence/life/math";
import { shift } from "@/components/research/math";
import { monthNumber } from "@/lib/indicator";
import { step, type Evidence } from "@/lib/ask/evidence";
import { describe } from "@/lib/ask/answer";
import { Detective } from "./detective";
import { Citation } from "./citation";
function Basket() {
  const [rate, set] = useState(5);
  return (
    <details>
      <summary>Why can prices rise as inflation slows?</summary>
      <label>
        Illustrative second year inflation · {rate}%
        <input type="range" min="-5" max="10" value={rate} onChange={(e) => set(+e.target.value)} />
      </label>
      <p>
        A ₹100 basket at 10% becomes ₹110. The next year it costs {cash(grow(110, rate, 1))}.{" "}
        {rate > 0
          ? "Even a smaller positive rate raises prices."
          : rate === 0
            ? "Prices stay flat."
            : "A negative rate brings prices down."}
      </p>
    </details>
  );
}
export function Visual({
  points,
  expanded,
  detective,
  onSelect,
  style: chosen,
  setStyle: choose,
}: {
  style?: string;
  setStyle?: (s: string) => void;
  onSelect?: (p: Evidence) => void;
  points: Evidence[];
  expanded: boolean;
  detective: boolean;
}) {
  const [size, resize] = useState(expanded ? points.length : 12),
    [date, select] = useState(""),
    [bar, toggle] = useState(false);
  const rows = points.slice(-size),
    p = rows.find((x) => x.period === date) ?? rows.at(-1)!;
  const prior = points.find((x) => x.period === shift(p.period, -step(p.code)));
  const styles = {
    Simple:
      p.metric === "level"
        ? "A level tells you where the measure stands. A change tells you how it moved."
        : p.value === 0
          ? "The measure stayed flat over the comparison."
          : "The measure was " +
            (p.value > 0 ? "higher" : "lower") +
            " than " +
            (p.metric === "annual" ? "one year earlier." : "the preceding period."),
    Student:
      "First check the unit. Compare like periods on one base. A change from 5% to 4% is a fall of one percentage point. Did the level itself fall?",
    Professional:
      "Compare pay and living costs over the same dates. Only consumer prices approximate household spending. Your own basket may differ.",
    Business:
      "Compare input invoices against wholesale goods and sales volumes against output. Neither index measures your own margin.",
    Research:
      "This view uses the current base only. Annual rates compare the same period one year apart. Percentage change = 100 × (new / old − 1). Published rates may differ from rounded levels. Revisions can change comparisons.",
  };
  const [mode, update] = useState("Simple");
  const style = (chosen ?? mode) as keyof typeof styles;
  const set = choose ?? update;
  // SeriesChart joins adjacent ordinal positions. GDP dates begin three months apart.
  const ordinal = (date: string) => monthNumber(date) / step(p.code);
  const chart = rows.flatMap((r, i) => {
    const v = {
      n: ordinal(r.period),
      label: period(r.code, r.period).replace(/FY(\d{4}).*$/, "FY$1"),
      value: r.value,
      tip: [r.metric],
    };
    return i && v.n - ordinal(rows[i - 1].period) > 1 ? [{ ...v, n: v.n - 1, label: "Gap", value: null }, v] : [v];
  });
  return (
    <>
      <label>
        Explain it my way
        <select value={style} onChange={(e) => set(e.target.value as keyof typeof styles)}>
          {Object.keys(styles).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <p>{styles[style]}</p>
      <Detective points={points} p={p} open={detective} />
      {p.code === "cpi" && <Basket />}
      <details open={expanded}>
        <summary>Show me · {points.length} available readings</summary>
        <div className="actions">
          <button aria-pressed={bar} onClick={() => toggle(!bar)}>
            Bars
          </button>
          <button aria-pressed={size === points.length} onClick={() => resize(points.length)}>
            Full range
          </button>
          <button onClick={() => resize(6)}>Last six</button>
        </div>
        <SeriesChart
          key={size}
          points={chart}
          mode={bar ? "bar" : "line"}
          name={p.code.toUpperCase() + " " + p.metric}
          yLabel={p.unit}
          onInspect={(n) => {
            const row = rows.find((x) => ordinal(x.period) === n);
            if (row) {
              select(row.period);
              onSelect?.(row);
            }
          }}
        />
        <label>
          Explain this point
          <select
            value={p.period}
            onChange={(e) => {
              select(e.target.value);
              onSelect?.(rows[e.target.selectedIndex]);
            }}
          >
            {rows.map((r) => (
              <option key={r.period} value={r.period}>
                {period(p.code, r.period)}
              </option>
            ))}
          </select>
        </label>
        <p aria-live="polite">
          {describe(p)}
          {prior
            ? " · Change from " +
              period(p.code, prior.period) +
              " = " +
              show(p.value - prior.value, 4) +
              " " +
              (p.metric === "level" ? p.unit : "percentage points")
            : " · Previous period unavailable"}
        </p>
        <Citation key={p.id} point={p} />
        <details>
          <summary>Data table</summary>
          <table>
            <caption>
              {p.code.toUpperCase()} · {p.metric} · Base {p.source.baseYear}
            </caption>
            <thead>
              <tr>
                <th>Period</th>
                <th>{p.unit}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <th scope="row">{period(r.code, r.period)}</th>
                  <td>{show(r.value, 4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </details>
    </>
  );
}
