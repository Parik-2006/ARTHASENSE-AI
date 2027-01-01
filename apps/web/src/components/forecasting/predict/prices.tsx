import { parse, show } from "@/components/intelligence/life/math";
import { names } from "../studio/rules";
import { Trace } from "../studio/spark";
import { Follow } from "../studio/follow";
import { Art } from "./art";
import { Band, changeText, money } from "./meaning";
import {
  cost,
  link,
  period,
  number,
  type Stock,
  type Estimate,
  type Model,
} from "./records";

export function Reliability({
  p,
  amount,
  stock,
}: {
  p: Estimate;
  amount: number;
  stock: Stock;
}) {
  const range = p.bounds ?? p.wide,
    ok = Number.isFinite(amount);
  const marker =
    range && range[1] > range[0]
      ? (100 * (p.value - range[0])) / (range[1] - range[0])
      : 50;
  const data = stock.history
    .filter((o) => o.date <= p.origin)
    .map((o) => (o.date === p.origin ? { date: o.date, value: p.start } : o));
  return (
    <section>
      <h2>How reliable is this estimate?</h2>
      <p>
        {names[p.model]} · {p.code === "cpi" ? "Basket cost" : "Purchase cost"}{" "}
        by {period(p.code, p.target)}
      </p>
      {range && ok ? (
        <div className="fpInterval">
          <div>
            <i style={{ left: marker + "%" }} />
          </div>
          <div className="fpAmounts">
            {[range[0], p.value, range[1]].map((n, i) => (
              <div key={i}>
                {["Lower", "Main estimate", "Higher"][i]}
                <b>{money(cost(amount, p, n))}</b>
              </div>
            ))}
          </div>
          <small>
            This {p.bounds ? 80 : 95}% estimated range describes uncertainty in
            the index. The actual cost could be higher or lower.
          </small>
        </div>
      ) : (
        <p>
          {range
            ? "Enter a valid amount to see the cost range."
            : "No range was saved for this estimate."}
        </p>
      )}
      <p>
        {p.test
          ? "Across " +
            p.test.count +
            " tests with past data, the average absolute error was " +
            number(p.test.mae) +
            " index points. This does not guarantee future accuracy."
          : "No matching set of historical tests was verified for this estimate."}
      </p>
      <details>
        <summary>Index values and saved evidence</summary>
        <p>
          {p.unit} · Starting value {p.start} · Predicted value {p.value}
        </p>
        <Band p={p} />
        {p.bounds && p.wide && (
          <p>
            95% interval · {number(p.wide[0])} to {number(p.wide[1])}
          </p>
        )}
        <p>
          Equivalent cost = entered amount × predicted index ÷ starting index.
          The change covers the selected period.
        </p>
        <a href={"/forecasting/experiments/" + p.id + "?view=research"}>
          Saved prediction #{p.id}
        </a>
        {p.test && (
          <>
            {" "}
            ·{" "}
            <a
              href={"/forecasting/experiments/" + p.test.id + "?view=research"}
            >
              Test #{p.test.id}
            </a>
          </>
        )}
      </details>
      <details>
        <summary>View detailed chart</summary>
        {data.length > 1 && (
          <div className="studio">
            <Trace
              key={p.key}
              data={data}
              target={p.target}
              origin={p.origin}
              marks={[{ label: names[p.model], value: p.value }]}
            />
          </div>
        )}
        <a href={link(p, true)}>
          Interactive chart, intervals and downloads in Research →
        </a>
      </details>
      <details>
        <summary>Follow prediction</summary>
        <Follow
          key={p.key}
          item={{ code: p.code, id: p.id, target: p.target }}
        />
      </details>
      <div className="fpLine">
        <a
          href={
            "/forecasting/comparison?indicator=" +
            p.code +
            "&horizon=" +
            p.months +
            "&model=" +
            p.model
          }
        >
          Compare models →
        </a>
        <a href={"/indicators/" + p.code}>
          View historical {p.code.toUpperCase()} →
        </a>
      </div>
    </section>
  );
}
export function Prices({
  p,
  selected,
  focus,
  models,
  input,
  set,
}: {
  input: string;
  set: (v: string) => void;
  p: Estimate;
  selected: Estimate[];
  focus: (m: Model) => void;
  models: Model[];
}) {
  const cpi = p.code === "cpi",
    preset = cpi
      ? [1000, 5000, 10000, 25000, 50000]
      : [10000, 25000, 50000, 100000, 500000];

  const amount = parse(input),
    valid = Number.isFinite(amount);
  function delta(o: Estimate) {
    const n = cost(amount, o) - amount;
    return Math.abs(n) < 0.005
      ? "No change to the nearest paise"
      : money(Math.abs(n)) + (n > 0 ? " more" : " less");
  }
  return (
    <>
      <div className="fpCost">
        {selected.length > 1 && (
          <label>
            Illustration and explanation{" "}
            <select
              value={p.model}
              onChange={(e) => focus(e.target.value as Model)}
            >
              {selected.map((o) => (
                <option key={o.model} value={o.model}>
                  {names[o.model]}
                </option>
              ))}
            </select>
          </label>
        )}
        <h2>{changeText(p)}</h2>
        <p>
          {names[p.model]} · {period(p.code, p.origin)} to{" "}
          {period(p.code, p.target)} · Cumulative change
        </p>
        <div className="fpDuo">
          <div>
            <label>
              {cpi
                ? "How much do you currently spend?"
                : "What does your purchase cost now?"}{" "}
              (₹)
              <input
                inputMode="decimal"
                autoComplete="off"
                value={input}
                aria-invalid={!valid}
                aria-describedby="amount-note"
                onChange={(e) => set(e.target.value)}
              />
            </label>
            <div className="fpChips">
              {preset.map((n) => (
                <button
                  key={n}
                  aria-pressed={amount === n}
                  onClick={() => set(String(n))}
                >
                  ₹{show(n)}
                </button>
              ))}
            </div>
            <small id="amount-note">
              {valid
                ? "Calculated on this device."
                : "Enter an amount from ₹0 to ₹1,00,00,00,000 without commas."}
            </small>
            <p>
              {cpi
                ? "This illustration follows average national prices. Your actual expenses may differ."
                : "Actual costs depend on the specific goods a business purchases."}
            </p>
            {!cpi && (
              <details>
                <summary>Will customers pay the same increase?</summary>Retail
                prices can change differently because transport, taxes and
                business expenses also affect the final price.
              </details>
            )}
          </div>
          <div className="fpPair" aria-live="polite">
            {[amount, cost(amount, p)].map((v, i) => (
              <div key={i}>
                <Art code={p.code} />
                <small>
                  {i ? "Estimated" : "Starting"} {cpi ? "basket" : "purchase"}
                </small>
                <strong key={String(v)}>{valid ? money(v) : "—"}</strong>
              </div>
            ))}
            <b>{valid && delta(p)}</b>
          </div>
        </div>
        {models.length > 1 && valid && (
          <table className="fpTable">
            <thead>
              <tr>
                <th>Model</th>
                <th>Estimated cost</th>
                <th>Difference</th>
              </tr>
            </thead>
            <tbody>
              {models.map((m) => {
                const item = selected.find((o) => o.model === m);
                return (
                  <tr key={m}>
                    <th scope="row">{names[m]}</th>
                    <td>{item ? money(cost(amount, item)) : "Unavailable"}</td>
                    <td>{item ? delta(item) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
