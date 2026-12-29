"use client";
import { useState } from "react";
import { cash, show, basket, yearRows, parse, rate } from "./math";
import { Field, Rate, Export, Figures, Paths, useTime } from "./controls";
const initial = [
  "Rent",
  "Groceries",
  "Transport",
  "Utilities",
  "Education",
  "Healthcare",
  "Entertainment",
  "Other",
].map((name, j) => ({
  name,
  amount: String([12000, 6500, 3000, 1500, 3000, 1500, 1000, 1500][j]),
  r: "5",
}));
export function Lifestyle() {
  const [detail, mode] = useState(false),
    [separate, each] = useState(false),
    [costs, set] = useState(initial),
    [amount, total] = useState("30000"),
    [inflation, p] = useState("5");
  const { n, i, move, control } = useTime();
  function update(j: number, key: string, v: string) {
    set(costs.map((x, k) => (k === j ? { ...x, [key]: v } : x)));
  }
  const items = (
    detail ? costs : [{ name: "Household", amount, r: inflation }]
  ).map((x) => ({
    name: x.name.trim(),
    amount: parse(x.amount),
    r: rate(detail && separate ? x.r : inflation),
  }));
  const ready = items.every(
    (x) => x.name && Number.isFinite(x.amount) && Number.isFinite(x.r),
  );
  const rows = ready ? yearRows(n, (year) => basket(items, year)) : [];
  const row = rows[i],
    start = rows[0]?.total;
  const biggest = row
    ? items.reduce(
        (a, x, j) =>
          Math.abs(row.values[j] - x.amount) >
          Math.abs(row.values[a] - items[a].amount)
            ? j
            : a,
        0,
      )
    : 0;
  return (
    <>
      <h2>Your future lifestyle</h2>
      <p>
        Compare today’s monthly spending with the cost of the same basket later.
        Try one rate or edit costs category by category. Each mode keeps its own
        example.
      </p>
      <div className="chips">
        <button aria-pressed={!detail} onClick={() => mode(false)}>
          Simple
        </button>
        <button aria-pressed={detail} onClick={() => mode(true)}>
          Detailed
        </button>
      </div>
      <div className="split">
        <div className="pad">
          {detail && (
            <label>
              <input
                type="checkbox"
                checked={separate}
                onChange={() => each(!separate)}
              />{" "}
              Individual category rates
            </label>
          )}
          {!detail && (
            <Field label="Monthly spending (₹)" v={amount} set={total} />
          )}
          {(!detail || !separate) && (
            <Rate label="Annual cost increase" v={inflation} set={p} />
          )}
          {control}
          {detail && (
            <>
              <div className="costs">
                {costs.map((x, j) => (
                  <div key={j}>
                    {j >= 8 && (
                      <>
                        <label>
                          Category {j + 1}
                          <input
                            autoComplete="off"
                            maxLength={40}
                            value={x.name}
                            onChange={(e) => update(j, "name", e.target.value)}
                          />
                        </label>
                        <button
                          onClick={() => set(costs.filter((_, k) => k !== j))}
                        >
                          Remove {j + 1}
                        </button>
                      </>
                    )}
                    <Field
                      label={(x.name.trim() || "Name required") + " (₹)"}
                      v={x.amount}
                      set={(v) => update(j, "amount", v)}
                    />
                    {separate && (
                      <Field
                        label={x.name + " annual %"}
                        v={x.r}
                        set={(v) => update(j, "r", v)}
                        min={-50}
                        max={50}
                      />
                    )}
                  </div>
                ))}
              </div>
              <button
                disabled={costs.length >= 16}
                onClick={() =>
                  set([
                    ...costs,
                    {
                      name: "Custom " + (costs.length - 7),
                      amount: "0",
                      r: inflation,
                    },
                  ])
                }
              >
                Add category
              </button>
            </>
          )}
          <button
            onClick={() => {
              total("0");
              set(initial.map((x) => ({ ...x, amount: "0" })));
            }}
          >
            Clear amounts
          </button>
        </div>
        {row && (
          <div className="pad">
            <div className="kicker">Year {i} · monthly cost</div>
            <strong className="heroNum">{cash(row.total)}</strong>
            <p aria-live="polite">
              Monthly difference {cash(row.delta)}{" "}
              {row.change !== null &&
                " · " + show(row.change) + "% since today"}
            </p>
            <Paths
              lines={[
                { label: "Monthly spending", vs: rows.map((r) => r.total) },
                { label: "Today", vs: rows.map(() => start) },
              ]}
              index={i}
              select={move}
              fmt={cash}
            />
            <Figures
              list={[
                ["Today · annual", cash(start * 12)],
                ["Year " + i + " · annual", cash(row.annual)],
              ]}
            />
            {detail && (
              <>
                <h3>Where it goes</h3>
                <p>
                  Largest shift · {items[biggest].name}{" "}
                  {cash(row.values[biggest] - items[biggest].amount)}
                </p>
                {items.map((x, j) => (
                  <div key={j}>
                    <div className="spread">
                      <span>{x.name}</span>
                      <b>
                        {cash(x.amount)} → {cash(row.values[j])}
                      </b>
                    </div>
                    <div className="meter">
                      <i
                        style={{
                          width:
                            (row.total
                              ? (100 * row.values[j]) / row.total
                              : 0) + "%",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </>
            )}
            <details>
              <summary>How costs add up</summary>
              {items.map((x, j) => (
                <p key={j}>
                  {x.name} · {cash(x.amount)} × (1 + {x.r}/100)^{i} ={" "}
                  {cash(row.values[j])}
                </p>
              ))}
              <p>
                Sum unrounded monthly amounts. Annual equivalent is that month ×
                12. Category rates are hypothetical and spending patterns are
                fixed.
              </p>
            </details>
            <Export
              name="household"
              method="Sum monthly amounts compounded by category. Annual equivalent equals monthly times 12."
              rows={rows.flatMap((r, year) =>
                items.map((x, j) => ({
                  year,
                  duration: n,
                  category: x.name,
                  start_inr: x.amount,
                  annual_pct: x.r,
                  monthly_inr: r.values[j],
                  total_monthly_inr: r.total,
                  annual_inr: r.annual,
                  change_pct: r.change,
                })),
              )}
            />
          </div>
        )}
      </div>
    </>
  );
}
