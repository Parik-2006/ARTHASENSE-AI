import type { Code } from "@/components/research/math";
import { shift } from "@/components/research/math";
import { monthNumber } from "@/lib/indicator";
import { evidence, type Collection } from "@/lib/ask/evidence";
import { verified } from "@/lib/ask/claims";
import { SeriesChart } from "@/components/indicators/series-chart";
import { describe } from "@/lib/ask/answer";
import { Citation } from "./citation";
import { period, show } from "@/components/intelligence/life/math";
export function Pair({
  data,
  left = "cpi",
  right = "wpi",
  years,
}: {
  data: Collection[];
  left?: Code;
  right?: Code;
  years?: number;
}) {
  function rates(code: Code) {
    const s = data.find((x) => x.code === code);
    if (!s || code === "gdp") return [];
    return [...(s.back ? evidence(s.back, "annual") : []), ...evidence(s, "annual")].filter(verified);
  }
  const second = rates(right);
  const all = rates(left).flatMap((a) => {
    const b = second.find((x) => x.period === a.period);
    return b ? [{ a, b }] : [];
  });
  const last = all.at(-1);
  if (!last) return <p>No compatible pair of annual readings.</p>;
  const from = years ? shift(last.a.period, -12 * years) : undefined;
  const rows = all.filter((x) => !from || x.a.period >= from);
  const missing = from && rows[0]?.a.period !== from;
  const gap = last.a.value - last.b.value;
  return (
    <>
      {missing && (
        <p role="status">The requested full range is unavailable. Showing only shared annual observations.</p>
      )}
      <p>
        Latest shared month · {left.toUpperCase()} minus {right.toUpperCase()} = {show(gap, 4)} percentage points. These
        annual rates describe different measures.
      </p>
      {[last.a, last.b].map((p) => (
        <div key={p.id}>
          <strong>{describe(p)}</strong>
          <Citation point={p} />
        </div>
      ))}
      <details>
        <summary>Compare annual rates · {rows.length} common months</summary>
        <SeriesChart
          name={left.toUpperCase()}
          overlayName={right.toUpperCase()}
          mode="line"
          yLabel="Annual %"
          points={rows.map(({ a, b }) => ({
            n: monthNumber(a.period),
            label: period(a.code, a.period),
            value: a.value,
            overlay: b.value,
            tip: [describe(a), describe(b)],
          }))}
        />
        <table>
          <thead>
            <tr>
              <th>Month</th>
              <th>{left.toUpperCase()} %</th>
              <th>{right.toUpperCase()} %</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ a, b }) => (
              <tr key={a.id}>
                <th>{period(a.code, a.period)}</th>
                <td>{show(a.value)}</td>
                <td>{show(b.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
