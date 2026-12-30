"use client";
import { useState } from "react";
import {
  type Data,
  project,
  number,
  power,
  ratio,
  shift,
  fmt,
  unit,
  download,
  fy,
} from "./math";
import { Box, Select, Plot, Table, useChoice } from "./ui";

export function Scenarios({ archive, code, heads }: Data) {
  const { q, change } = useChoice();
  const h = archive.history.filter((o) => o.kind === "official current");
  const start = h.find((o) => o.period === q.get("start")) ?? h[h.length - 1];
  const freq = code === "gdp" ? 4 : 12;
  const [reset, setReset] = useState(0);
  const [localAmount, setAmount] = useState("10000");
  const keys = ["baseline", "a", "b", "years"];
  const defaults = ["0", "2", "5", "2", "10000"];
  const vals = keys.map((k, i) => q.get(k) ?? defaults[i]).concat(localAmount);
  const [base, a, b, years, amount] = vals.map(number);
  const valid =
    (!q.has("start") || q.get("start") === start.period) &&
    [base, a, b].every((r) => r >= -50 && r <= 50) &&
    Number.isInteger(years) &&
    years >= 1 &&
    years <= 10 &&
    amount >= 0;
  const prior = h.find((o) => o.period === shift(start.period, -12));
  const recent = prior ? ratio(start.value, prior.value) : null;
  const money = code === "cpi";
  const labels = ["Baseline", "Alternative A", "Alternative B"];
  const rows = valid
    ? Array.from({ length: years * freq + 1 }, (_, i) => {
        const [baseline, A, B] = [base, a, b].map((r) =>
          project(start.value, r, i, freq),
        );
        return {
          period: shift(start.period, (i * 12) / freq),
          baseline,
          A,
          B,
          ...(money
            ? {
                power_base: power(amount, start.value, baseline),
                power_A: power(amount, start.value, A),
                power_B: power(amount, start.value, B),
              }
            : {}),
          indicator: code,
          unit: unit(code),
          base_year: start.base,
          starting_period: start.period,
          initial: start.value,
          annual_baseline_pct: base,
          annual_A_pct: a,
          change_baseline: baseline - start.value,
          change_A: A - start.value,
          change_B: B - start.value,
          cumulative_baseline_pct: ratio(baseline, start.value),
          cumulative_A_pct: ratio(A, start.value),
          cumulative_B_pct: ratio(B, start.value),
          difference_A: A - baseline,
          difference_B: B - baseline,
          frequency: start.frequency,
          source: start.source,
          annual_B_pct: b,
          amount: money ? amount : null,
          classification: i
            ? "hypothetical constant growth"
            : "official starting observation",
          snapshot: archive.snapshot,
          release: start.release,
        };
      })
    : [];
  const last = rows.at(-1);
  return (
    <>
      <Box
        title={
          code.toUpperCase() +
          " · " +
          (["cpi", "wpi"].includes(code) ? "Annual inflation" : "Annual growth")
        }
      >
        <p>
          Hypothetical paths with constant annual rates. Each indicator is
          independent. No causal response or model prediction is implied. The
          baseline assumes zero growth until you change it.
        </p>
        <div className="controls">
          <Select
            label="Starting period"
            value={start.period}
            options={h.map((o) => o.period)}
            onChange={(start) => change({ start })}
          />
          <label>
            Years (1–10)
            <input
              type="number"
              min="1"
              max="10"
              value={vals[3]}
              onChange={(e) => change({ years: e.target.value })}
            />
          </label>
          {money && (
            <label>
              Starting amount (₹)
              <input
                type="number"
                value={vals[4]}
                autoComplete="off"
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
          )}
        </div>
        <p>
          Official start · {fmt(start.value)} {unit(code)} ·{" "}
          {freq === 4 ? fy(start.period) : start.period} · base {start.base} ·{" "}
          <a href={start.source}>Source</a>
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          {labels.map((l, i) => (
            <div key={l}>
              <label>
                {l} (%)
                <input
                  type="number"
                  min="-50"
                  max="50"
                  step="any"
                  value={vals[i]}
                  onChange={(e) => change({ [keys[i]]: e.target.value })}
                />
              </label>
              <input
                aria-label={l + " slider"}
                className="w-full"
                type="range"
                min="-50"
                max="50"
                step="0.1"
                value={Number(vals[i]) || 0}
                onChange={(e) => change({ [keys[i]]: e.target.value })}
              />
            </div>
          ))}
        </div>
        <div className="controls">
          {recent != null && Math.abs(recent) <= 50 && (
            <button onClick={() => change({ baseline: recent.toFixed(5) })}>
              Use recent YoY ({fmt(recent)}%) as baseline
            </button>
          )}
          <button
            onClick={() => {
              change({
                baseline: "0",
                a: "2",
                b: "5",
                years: "2",

                start: "",
              });
              setAmount("10000");
              setReset(reset + 1);
            }}
          >
            Reset assumptions
          </button>
        </div>
      </Box>
      {!last ? (
        <p role="alert">
          Choose an available starting period. Use rates from −50 to 50%, whole
          years from 1 to 10 and a nonnegative amount. Enter up to six decimal
          places.
        </p>
      ) : (
        <>
          <Box title="Compare outcomes">
            <Plot
              key={reset}
              label={"Illustrative levels · " + unit(code)}
              dates={rows.map((r) => r.period)}
              series={{
                Baseline: rows.map((r) => r.baseline),
                A: rows.map((r) => r.A),
                B: rows.map((r) => r.B),
              }}
            />
            <Table
              heads={[
                "Path",
                "Initial",
                "End",
                "Change",
                "Cumulative %",
                "vs baseline",
                "Rate gap (pp)",
                ...(money ? ["Purchasing power ₹"] : []),
              ]}
              rows={[last.baseline, last.A, last.B].map((v, i) => [
                labels[i],
                fmt(start.value),
                fmt(v),
                fmt(v - start.value),
                fmt(ratio(v, start.value)),
                fmt(v - last.baseline),
                fmt([base, a, b][i] - base),
                ...(money ? [fmt(power(amount, start.value, v))] : []),
              ])}
            />
            <details>
              <summary>Explain calculation</summary>
              <p>
                At step t the value is {fmt(start.value)} × (1 + annual % /
                100)^(t / {freq}). Equivalent{" "}
                {freq === 4 ? "quarterly" : "monthly"} baseline rate is{" "}
                {fmt((Math.pow(1 + base / 100, 1 / freq) - 1) * 100)}%. No
                seasonal adjustment.{" "}
                {money
                  ? "Purchasing power in starting rupees equals the amount × starting CPI / projected CPI."
                  : ""}
              </p>
            </details>
            <button
              onClick={() => download(code + "-scenario-" + start.period, rows)}
            >
              Download scenario CSV
            </button>
          </Box>
          <Box title="Period-by-period comparison">
            <Table
              heads={[
                "Period",
                "Baseline",
                "A",
                "B",
                ...(money ? ["Real ₹ base", "Real ₹ A", "Real ₹ B"] : []),
              ]}
              rows={rows.map((r) => [
                freq === 4 ? fy(r.period) : r.period,
                fmt(r.baseline),
                fmt(r.A),
                fmt(r.B),
                ...(money
                  ? [fmt(r.power_base), fmt(r.power_A), fmt(r.power_B)]
                  : []),
              ])}
            />
          </Box>
        </>
      )}
      {heads && heads.length > 0 && (
        <Box title="Independent one-year assumptions">
          <p>
            Each row starts at its own latest release. Adjust annual rates
            separately. Changing one rate leaves the other indicators unchanged.
            Cross-indicator effects lack sufficient release-aware evidence.
          </p>
          <Table
            heads={[
              "Indicator",
              "Period",
              "Base",
              "Start",
              "Annual %",
              "After one year",
            ]}
            rows={heads.map((o) => {
              const k = "rate_" + o.indicator,
                v = q.get(k) ?? "0",
                rate = number(v);
              return [
                o.indicator +
                  (o.indicator === "GDP" ? " (₹ crore)" : " (index)"),
                o.period,
                o.base_year,
                fmt(o.value),
                <input
                  key={k}
                  style={{ minWidth: 100 }}
                  aria-label={o.indicator + " independent rate"}
                  type="number"
                  value={v}
                  onChange={(e) => change({ [k]: e.target.value })}
                />,
                rate >= -50 && rate <= 50
                  ? fmt(project(o.value, rate, 12, 12))
                  : "Use −50 to 50%",
              ];
            })}
          />
          <button
            onClick={() =>
              change(
                Object.fromEntries(
                  heads.map((o) => ["rate_" + o.indicator, "0"]),
                ),
              )
            }
          >
            Reset independent rates
          </button>
        </Box>
      )}
    </>
  );
}
