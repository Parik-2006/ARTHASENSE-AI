import { useState } from "react";
import { cash } from "@/components/intelligence/life/math";
import { download } from "@/components/research/math";
import { example, timeline, type Path, type assumptions } from "@/lib/ask/future";
const labels: Path = {
  income: "Monthly income ₹",
  expenses: "Monthly expenses including rent ₹",
  rent: "Rent within expenses ₹",
  rentRate: "Annual rent increase %",
  raise: "Annual raise %",
  prices: "Annual inflation %",
  extra: "Additional monthly spending ₹",
};
export function Future({ initial }: { initial: ReturnType<typeof assumptions> }) {
  const [a, A] = useState(initial.values),
    [b, B] = useState({ ...initial.values, raise: "8" }),
    [year, set] = useState(initial.year);
  const first = timeline(a),
    second = timeline(b),
    x = first?.[year],
    y = second?.[year];
  function fields(path: Path, update: (p: Path) => void) {
    return (
      <div className="future-grid">
        {(Object.keys(labels) as (keyof Path)[]).map((key) => (
          <label key={key}>
            {labels[key]}
            <input
              autoComplete="off"
              inputMode="decimal"
              value={path[key]}
              onChange={(e) => update({ ...path, [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
    );
  }
  return (
    <section>
      <h2>My Economic Future</h2>
      <p>
        Hypothetical monthly amounts in rupees. Constant annual rates for up to 20 years. No taxes or returns. Check
        every field.{" "}
        {initial.parsed.length
          ? "Initially recognised " + initial.parsed.join(", ") + ". Other fields use examples."
          : "Illustrative values only."}
      </p>
      {fields(a, A)}
      <details>
        <summary>Alternative path · edit assumptions</summary>
        {fields(b, B)}
      </details>
      <div className="actions">
        <button onClick={() => B({ ...a })}>Copy path</button>
        <button
          onClick={() => {
            A(b);
            B(a);
          }}
        >
          Swap
        </button>
        <button
          onClick={() => {
            A(example);
            B({ ...example, raise: "8" });
            set(1);
          }}
        >
          Reset examples
        </button>
      </div>
      <label>
        Inspect year {year}
        <input type="range" min={0} max={20} value={year} onChange={(e) => set(+e.target.value)} />
      </label>
      {x && y && first && second ? (
        <>
          <div aria-live="polite">
            <strong>
              Year {year} · {cash(x.real)} in today’s money
            </strong>
            <p>
              Purchasing power{" "}
              {Math.abs(x.real - Number(a.income)) < 0.005
                ? "is unchanged"
                : x.real > Number(a.income)
                  ? "rises"
                  : "falls"}
              . A raise matching inflation preserves buying power. The alternative leaves {cash(y.surplus - x.surplus)}{" "}
              more per month (negative means less).
            </p>
          </div>
          <table>
            <caption>Monthly estimates · year {year}</caption>
            <thead>
              <tr>
                <th>Measure</th>
                <th>Current path</th>
                <th>Alternative</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ["nominal", "Income"],
                  ["real", "Real income"],
                  ["required", "Pay to maintain buying power"],
                  ["expenses", "Costs"],
                  ["surplus", "Surplus"],
                  ["change", "Surplus change vs today"],
                ] as const
              ).map(([k, title]) => (
                <tr key={k}>
                  <th scope="row">{title}</th>
                  <td>{cash(x[k])}</td>
                  <td>{cash(y[k])}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <details>
            <summary>Explain my result</summary>Income grows by (1 + raise / 100) each year. Divide by (1 + inflation /
            100) for each year to get today’s value. Rent grows separately. Other costs plus extra spending grow with
            inflation. Surplus subtracts costs from nominal income. Both paths use their own starting amounts.
          </details>
          <button
            onClick={() =>
              download(
                "hypothetical-paths",
                [first, second].flatMap((rows, i) =>
                  rows
                    .slice(0, year + 1)
                    .map((row) => ({
                      path: i ? "Alternative" : "Current",
                      ...(i ? b : a),
                      startingExpenses: (i ? b : a).expenses,
                      ...row,
                    })),
                ),
              )
            }
          >
            Download both paths through year {year}
          </button>
        </>
      ) : (
        <p role="alert">
          Check both paths. Enter amounts from 0 to 1 billion, rent no higher than expenses and rates between −50 and
          50. Use plain numbers.
        </p>
      )}
    </section>
  );
}
