"use client";
import { useState } from "react";
import {
  cash,
  show,
  grow,
  equivalent,
  yearRows,
  parse,
  rate,
  period,
  labels,
  type Series,
} from "./math";
import { shift, ratio } from "@/components/research/math";
import { Field, Rate, Export, Figures, Paths, useTime } from "./controls";
const types = [
  "Household expenditure",
  "Monthly salary",
  "Purchasing power",
  "Consumer prices",
  "Wholesale prices",
  "Industrial production",
  "Real GDP",
];
function independent(v: number, r: number, y: number, inverse: boolean) {
  return inverse ? v / grow(1, r, y) : grow(v, r, y);
}
export function Compare({ data }: { data: Series[] }) {
  const [kind, pick] = useState(types[0]),
    [amount, set] = useState("30000"),
    [paths, edit] = useState([
      { label: "Scenario A", r: "4" },
      { label: "Scenario B", r: "7" },
    ]);
  const { n, i, move, control } = useTime();
  const source = data.find((s) => labels[s.code] === kind),
    x = source?.history.at(-1),
    v = source ? (x?.value ?? NaN) : parse(amount);
  const [a, b] = paths.map((t) => rate(t.r)),
    inverse = kind === types[2],
    unit = x?.unit ?? (inverse ? "today’s ₹" : "₹ per month");
  const fmt = source ? (z: number) => show(z) : cash;
  const rows = [a, b, v].every(Number.isFinite)
    ? yearRows(n, (year) => {
        const A = independent(v, a, year, inverse),
          B = independent(v, b, year, inverse);
        return {
          year,
          duration: n,
          kind,
          start: v,
          unit,
          starting_period: x?.period ?? "Today",
          release: x?.release,
          label_A: paths[0].label,
          label_B: paths[1].label,
          pct_A: a,
          pct_B: b,
          A,
          B,
          difference_B_A: B - A,
          gap_pct_start: v ? (100 * (B - A)) / v : null,
        };
      })
    : [];
  const r = rows[i];
  return (
    <>
      <h2>Two possible futures</h2>
      <p>
        Start in the same place. Change just the annual rate and see when the
        paths diverge. Swap reverses the comparison. Copy gives both paths the
        same assumptions.
      </p>
      <div className="split">
        <div className="pad">
          <label>
            Compare
            <select value={kind} onChange={(e) => pick(e.target.value)}>
              {types.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          {source ? (
            x ? (
              <p>
                Official start · {period(source.code, x.period)} · {show(v)}{" "}
                {unit} · <a href={x.source}>Source</a>
              </p>
            ) : (
              <p role="alert">Official level unavailable.</p>
            )
          ) : (
            <Field
              label={
                inverse ? "Fixed amount (₹)" : "Starting monthly amount (₹)"
              }
              v={amount}
              set={set}
            />
          )}
          {paths.map((t, j) => (
            <div key={j}>
              <label>
                Label {j ? "B" : "A"}
                <input
                  autoComplete="off"
                  value={t.label}
                  maxLength={32}
                  onChange={(e) =>
                    edit(
                      paths.map((u, k) =>
                        k === j ? { ...u, label: e.target.value } : u,
                      ),
                    )
                  }
                />
              </label>
              <Rate
                label={
                  (j ? "B" : "A") + (inverse ? " inflation" : " annual change")
                }
                v={t.r}
                set={(r) =>
                  edit(paths.map((u, k) => (k === j ? { ...u, r } : u)))
                }
              />
            </div>
          ))}
          <div className="chips">
            <button onClick={() => edit([...paths].reverse())}>
              Swap paths
            </button>
            <button
              onClick={() => edit([paths[0], { ...paths[1], r: paths[0].r }])}
            >
              Copy A to B
            </button>
          </div>
          {control}
        </div>
        {r && (
          <div className="pad">
            <div className="kicker">
              Year {i} · B minus A · {unit}
            </div>
            <strong className="heroNum">{fmt(r.B - r.A)}</strong>
            <p aria-live="polite">
              The rates differ by {show(Math.abs(b - a))} percentage points.
              {v > 0 &&
                " The signed gap is " +
                  show(r.gap_pct_start) +
                  "% of the start."}
            </p>
            <Paths
              lines={paths.map((t, j) => ({
                label: (j ? "B · " : "A · ") + t.label,
                vs: rows.map((r) => (j ? r.B : r.A)),
              }))}
              index={i}
              select={move}
              fmt={fmt}
            />
            <Figures
              list={[
                ["Start", fmt(v)],
                ["Absolute gap", fmt(Math.abs(r.B - r.A))],
              ]}
            />
            <details>
              <summary>Show calculation</summary>
              {[a, b].map((z, j) => (
                <p key={j}>
                  {fmt(v)} {inverse ? "÷" : "×"} (1 + {z}/100)^{i} ={" "}
                  {fmt(j ? r.B : r.A)} {unit}
                </p>
              ))}
              <p>
                {inverse
                  ? "A fixed sum loses buying power as prices rise."
                  : "Each path compounds its own level. No adjustment for other indicators."}
              </p>
            </details>
            <Export
              name="two-futures"
              rows={rows}
              method={
                inverse
                  ? "Fixed nominal amount divided by compounded price factor"
                  : "Start times annual factor to year"
              }
            />
          </div>
        )}
      </div>
    </>
  );
}
export function Economy({ data }: { data: Series[] }) {
  const [rates, set] = useState(["5", "3", "4", "5"]),
    [base, change] = useState("0"),
    [active, choose] = useState(data.map(() => true));
  const { n, i, move, control } = useTime();
  const rows = data.flatMap(({ code, history }, j) => {
    const x = history.at(-1),
      f = code === "gdp" ? 4 : 12,
      a = rate(base),
      b = rate(rates[j]);
    if (!active[j] || !x || ![a, b].every(Number.isFinite)) return [];
    return yearRows(n, (year) => ({
      indicator: code,
      year,
      duration: n,
      period: shift(x.period, 12 * year),
      unit: x.unit,
      base: x.base,
      release: x.release,
      start: x.value,
      starting_period: x.period,
      periods_per_year: f,
      baseline_pct: a,
      annual_pct: b,
      equivalent_pct: equivalent(b, f),
      baseline: grow(x.value, a, year * f, f),
      alternative: grow(x.value, b, year * f, f),
    }));
  });
  const valid = active.every(
    (v, j) => !v || (data[j].history.length && Number.isFinite(rate(rates[j]))),
  );
  return (
    <>
      <h2>Build your economy</h2>
      <p>
        These are independent examples. Changing inflation here cannot change
        the GDP path. GDP is one quarter of real output at constant prices. The
        indices measure levels on their own bases.
      </p>
      <div className="pad columns">
        {control}
        <Rate label="Shared annual baseline" v={base} set={change} />
      </div>
      <div className="chips">
        {["Prices at 4%", "Industry at 6%", "GDP at 7%"].map((x, k) => (
          <button
            key={x}
            onClick={() =>
              set(
                rates.map((v, j) =>
                  j === [0, 2, 3][k] ? ["4", "6", "7"][k] : v,
                ),
              )
            }
          >
            {x}
          </button>
        ))}
      </div>
      <div className="tiles">
        {data.map(({ code, history }, j) => {
          const x = history.at(-1),
            list = rows.filter((r) => r.indicator === code),
            r = list[i];
          return (
            <div className="pad" key={code}>
              <label>
                <input
                  type="checkbox"
                  checked={active[j]}
                  onChange={() =>
                    choose(active.map((v, k) => (j === k ? !v : v)))
                  }
                />{" "}
                {labels[code]}
              </label>
              {active[j] &&
                (x ? (
                  <>
                    <p>
                      <a href={x.source}>Official start</a> ·{" "}
                      {period(code, x.period)} · {show(x.value)} {x.unit}
                    </p>
                    <Rate
                      label={code.toUpperCase() + " annual change"}
                      v={rates[j]}
                      set={(s) => set(rates.map((v, k) => (k === j ? s : v)))}
                    />
                    {r && (
                      <>
                        <Paths
                          lines={[
                            {
                              label: "Alternative",
                              vs: list.map((z) => z.alternative),
                            },
                            {
                              label: "Baseline",
                              vs: list.map((z) => z.baseline),
                            },
                          ]}
                          index={i}
                          select={move}
                          fmt={(v) => show(v)}
                        />
                        <p>
                          {period(code, r.period)} · {show(r.alternative)}{" "}
                          {x.unit}. Difference from baseline{" "}
                          {show(r.alternative - r.baseline)}. Change from start{" "}
                          {show(ratio(r.alternative, x.value))}%.
                        </p>
                        <details>
                          <summary>Frequency and formula</summary>
                          {show(x.value)} × (1 + {r.annual_pct}/100)^{i}.
                          Equivalent {xCode(code)} rate = (1 + {r.annual_pct}
                          /100)^(1/{r.periods_per_year}) − 1 ={" "}
                          {show(r.equivalent_pct, 5)}%. These paths omit
                          seasonality and interactions.
                        </details>
                      </>
                    )}
                  </>
                ) : (
                  <p>Verified start unavailable.</p>
                ))}
            </div>
          );
        })}
      </div>
      {valid && rows.length > 0 ? (
        <Export
          name="economy"
          rows={rows}
          method="Independent start × annual factor ^ (periods / frequency)"
        />
      ) : (
        <p>
          Choose indicators with available starts and valid assumptions to
          export.
        </p>
      )}
    </>
  );
}
const xCode = (code: string) => (code === "gdp" ? "quarterly" : "monthly");
