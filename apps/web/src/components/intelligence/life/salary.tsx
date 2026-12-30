"use client";
import { useState } from "react";
import { cash, show, yearRows, parse, rate, pay } from "./math";
import { Field, Rate, Export, Figures, Paths, useTime } from "./controls";
export function Salary() {
  const [salary, set] = useState("50000"),
    [growth, g] = useState("5"),
    [inflation, p] = useState("6"),
    [real, toggle] = useState(false);
  const { n, i, move, control } = useTime(),
    s = parse(salary),
    a = rate(growth),
    b = rate(inflation);
  const rows = [s, a, b].every(Number.isFinite)
    ? yearRows(n, (year) => ({
        year,
        duration: n,
        start: s,
        growth_pct: a,
        inflation_pct: b,
        unit: "INR/month",
        ...pay(s, a, b, year),
      }))
    : [];
  const r = rows[i];
  return (
    <>
      <h2>Is your salary really growing?</h2>
      <p>
        Compare a pay rise with the cost of buying the same basket. Each rate
        applies once at the end of the year.
      </p>
      <div className="split">
        <div className="pad">
          <Field label="Monthly salary (₹)" v={salary} set={set} />
          <div className="chips">
            {[20000, 30000, 50000, 75000, 100000].map((v) => (
              <button key={v} onClick={() => set(String(v))}>
                {cash(v)}
              </button>
            ))}
          </div>
          <Rate label="Annual pay rise" v={growth} set={g} />
          <Rate label="Annual inflation" v={inflation} set={p} />
          {control}
          <button
            onClick={() => {
              set("");
              g("");
              p("");
            }}
          >
            Clear values
          </button>
        </div>
        {r && (
          <div className="pad">
            <div className="kicker">
              Year {i} · monthly pay in today’s rupees
            </div>
            <strong className="heroNum">{cash(r.real)}</strong>
            <p aria-live="polite">
              {!i || !s || a === b
                ? "Your buying power stays the same."
                : a > b
                  ? "Your pay buys more than it does today."
                  : "Your pay buys less than it does today."}{" "}
              {s > 0 && (
                <>
                  Real change {show(r.change)}% · {show(r.annualReal)}% per
                  year.
                </>
              )}
            </p>
            <Paths
              lines={
                real
                  ? [
                      { label: "Real pay", vs: rows.map((x) => x.real) },
                      { label: "Starting pay", vs: rows.map(() => s) },
                    ]
                  : [
                      { label: "Nominal pay", vs: rows.map((x) => x.nominal) },
                      { label: "Pay needed", vs: rows.map((x) => x.required) },
                      { label: "Starting pay", vs: rows.map(() => s) },
                    ]
              }
              index={i}
              select={move}
              fmt={cash}
            />
            <button aria-pressed={real} onClick={() => toggle(!real)}>
              Show purchasing power
            </button>
            <Figures
              list={[
                ["Future pay before inflation", cash(r.nominal)],
                ["Pay needed to keep pace", cash(r.required)],
                ["Monthly gap", cash(r.gap)],
                ["Today", cash(s)],
              ]}
            />
            <details>
              <summary>How is this calculated?</summary>
              <p>
                {cash(s)} × (1 + {a}/100)^{i} = {cash(r.nominal)}. Divide by (1
                + {b}/100)^{i} for today’s value. Required pay uses inflation
                alone. Real annual growth is the pay factor divided by the price
                factor, minus one. Gap equals nominal minus required pay.
              </p>
              <p>
                Fixed assumptions omit tax, bonuses, promotions, job changes,
                changing spending habits, personal prices, investments and
                shocks.
              </p>
            </details>
            <Export
              rows={rows}
              name="salary"
              method="Annual pay / price factor. Gap = pay minus required. Change in percent."
            />
          </div>
        )}
      </div>
      <div className="chips">
        <b>Try a different path</b>
        {[
          "Keep pace",
          "Pay grows faster",
          "Prices grow faster",
          "No raise",
          "Pay cut",
        ].map((x, j) => (
          <button
            key={x}
            onClick={() => {
              g(["6", "8", "4", "0", "-3"][j]);
              p("6");
            }}
          >
            {x}
          </button>
        ))}
      </div>
    </>
  );
}
