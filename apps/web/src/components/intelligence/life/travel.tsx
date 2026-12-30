"use client";
import { useState } from "react";
import { ratio } from "@/components/research/math";
import {
  at,
  annual,
  cash,
  cost,
  compatible,
  labels,
  parse,
  period,
  show,
  type Series,
} from "./math";
import { Field, Figures, Export } from "./controls";
export function Travel({ data }: { data: Series[] }) {
  const dates = Array.from(
    new Set(data.flatMap((s) => s.history.map((x) => x.period))),
  ).sort();
  const end = dates.length - 1;
  const [first, from] = useState(Math.max(0, end - 60)),
    [last, to] = useState(end),
    [v, set] = useState("1000");
  if (!dates.length)
    return (
      <p id="travel">
        Historical readings unavailable. <a href="/intelligence">Retry</a>
      </p>
    );
  const a = dates[first],
    b = dates[last],
    cpi = data.find((s) => s.code === "cpi")!,
    start = at(cpi, a),
    finish = at(cpi, b),
    money = parse(v);
  const r = start && finish ? cost(start, finish, money) : null;
  const rows = data.map((s) => {
    const x = at(s, a),
      y = at(s, b),
      code = s.code;
    return {
      indicator: code,
      from: a,
      to: b,
      first_period: x?.period,
      last_period: y?.period,
      first: x?.value,
      last: y?.value,
      unit: x?.unit ?? y?.unit,
      first_yoy_pct: x ? annual(s, x) : null,
      last_yoy_pct: y ? annual(s, y) : null,
      change_pct: x && y && compatible(x, y) ? ratio(y.value, x.value) : null,
      first_kind: x?.kind,
      last_kind: y?.kind,
      first_release: x?.release,
      last_release: y?.release,
      ...(code === "cpi" && r
        ? { rupees: money, equivalent_cost: r.later, real_value: r.power }
        : {}),
    };
  });
  function select(j: number) {
    from(j);
    if (j > last) to(j);
  }
  return (
    <div id="travel" className="travel">
      <div className="kicker">From the archive · latest available vintage</div>
      <h2>Economic time travel</h2>
      <p>
        Compare two observation periods. Later revisions may be included. GDP
        uses the quarter containing the month. Its release may have come later.
      </p>
      <div className="pad">
        <div className="spread">
          <strong className="heroNum">{period("cpi", a)}</strong>
          <span>through</span>
          <strong className="heroNum">{period("cpi", b)}</strong>
        </div>
        <input
          aria-label="Historical timeline"
          aria-valuetext={period("cpi", a)}
          type="range"
          min="0"
          max={end}
          value={first}
          onChange={(e) => select(+e.target.value)}
        />
        <div className="chips">
          <button disabled={!first} onClick={() => select(first - 1)}>
            Previous
          </button>
          <label>
            Year
            <select
              aria-label="Year"
              value={a.slice(0, 4)}
              onChange={(e) =>
                select(dates.findIndex((x) => x.startsWith(e.target.value)))
              }
            >
              {Array.from(new Set(dates.map((x) => x.slice(0, 4)))).map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </label>
          <label>
            Then
            <select
              aria-label="Then"
              value={a}
              onChange={(e) => select(dates.indexOf(e.target.value))}
            >
              {dates
                .filter((x) => x.slice(0, 4) === a.slice(0, 4))
                .map((x) => (
                  <option key={x} value={x}>
                    {period("cpi", x)}
                  </option>
                ))}
            </select>
          </label>
          <button disabled={first === end} onClick={() => select(first + 1)}>
            Next
          </button>
          <label>
            Compare with
            <select
              aria-label="Compare with"
              value={b}
              onChange={(e) => to(dates.indexOf(e.target.value))}
            >
              {dates.slice(first).map((x) => (
                <option key={x} value={x}>
                  {period("cpi", x)}
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={() => {
              to(end);
              from(end);
            }}
          >
            Latest
          </button>
        </div>
      </div>
      <div className="tiles">
        {rows.map((row, j) => {
          const s = data[j],
            x = at(s, a),
            y = at(s, b);
          return (
            <div className="pad" key={s.code}>
              <div className="kicker">
                {labels[s.code]} · {row.unit ?? "Unavailable"}
              </div>
              <Spark series={s} start={x?.period} end={y?.period} />
              <Figures
                list={[
                  ["Then", show(row.first ?? null)],
                  ["Later", show(row.last ?? null)],
                ]}
              />
              {[x, y].map((o, k) => (
                <div key={k}>
                  {k ? "Later" : "Then"} ·{" "}
                  {o ? (
                    <>
                      {period(s.code, o.period)} ·{" "}
                      {annual(s, o) === null
                        ? "Annual change unavailable"
                        : show(annual(s, o)) + "% YoY"}{" "}
                      · <a href={o.source}>{o.kind}</a>
                    </>
                  ) : (
                    "Unavailable for this period"
                  )}
                </div>
              ))}
              {row.change_pct !== null && (
                <p>Change between readings · {show(row.change_pct)}%</p>
              )}
              <details>
                <summary>Publication evidence</summary>
                {[x, y].map(
                  (o, k) =>
                    o && (
                      <small key={k}>
                        {o.release} ·{" "}
                        {o.published?.slice(0, 10) ?? "Date unavailable"} ·{" "}
                        {o.classification ?? "Unclassified"}
                      </small>
                    ),
                )}
              </details>
            </div>
          );
        })}
      </div>
      <div className="story">
        <div>
          <h3>What happened to your money?</h3>
          <Field label="Amount (₹)" v={v} set={set} />
          <div className="chips">
            {[100, 500, 1000, 5000, 10000].map((x) => (
              <button key={x} onClick={() => set(String(x))}>
                {cash(x)}
              </button>
            ))}
          </div>
        </div>
        {r ? (
          <div>
            <strong className="heroNum">{cash(r.later)}</strong>
            <p>
              Cost in {period("cpi", b)} of what {cash(money)} bought in{" "}
              {period("cpi", a)}. Consumer prices changed by {show(r.change)}%.
            </p>
            <p>
              A fixed {cash(money)} later buys {cash(r.power)} in earlier
              rupees.
            </p>
            <details>
              <summary>Show CPI calculation</summary>Equivalent cost ={" "}
              {cash(money)} × {show(finish!.value)} / {show(start!.value)}.
              Reverse the index ratio for buying power. Your basket may differ.
            </details>
          </div>
        ) : (
          <p>Enter a valid amount and choose two months with comparable CPI.</p>
        )}
      </div>
      <Export
        history
        name="historical-comparison"
        rows={rows}
        method="Level change and year-on-year ratios. CPI cost = amount × later / earlier. Purchasing power uses inverse."
      />
    </div>
  );
}

function Spark({
  series,
  start,
  end,
}: {
  series: Series;
  start?: string;
  end?: string;
}) {
  if (!start || !end || start === end) return null;
  const list = series.history.filter(
    (r) => r.period >= start && r.period <= end,
  );
  const min = Math.min(...list.map((r) => r.value)),
    max = Math.max(...list.map((r) => r.value));
  const months = (d: string) =>
    Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
  const points = list.map((r, i) => ({
    x:
      5 +
      (390 * (months(r.period) - months(start))) /
        (months(end) - months(start)),
    y: max === min ? 30 : 53 - (46 * (r.value - min)) / (max - min),
    move:
      i === 0 ||
      months(r.period) - months(list[i - 1].period) !==
        (series.code === "gdp" ? 3 : 1),
  }));
  return (
    <svg viewBox="0 0 400 60" aria-hidden="true" className="trace">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        d={points.map((p) => (p.move ? "M" : "L") + p.x + " " + p.y).join(" ")}
      />
      {[points[0], points[points.length - 1]].map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="4" fill="currentColor" />
      ))}
    </svg>
  );
}
