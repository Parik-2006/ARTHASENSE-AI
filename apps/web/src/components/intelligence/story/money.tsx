import { useState, useEffect } from "react";
import { at, parse, cost, show } from "../life/math";
import { Export } from "../life/controls";
import { compare, date, rupees, type Book } from "./model";
import { Icon } from "./examples";
import { annual } from "../life/math";

export function Money({
  books,
  a,
  b,
}: {
  books: Book[];
  a: string;
  b: string;
}) {
  const [input, set] = useState("1000"),
    [fixed, toggle] = useState(false),
    [blur, mark] = useState(false);
  useEffect(() => {
    const clear = () => set("1000");
    window.addEventListener("pagehide", clear);
    return () => window.removeEventListener("pagehide", clear);
  }, []);
  const c = books.find((s) => s.code === "cpi")!,
    x = at(c, a),
    y = at(c, b),
    amount = parse(input);
  const result = x && y && a < b ? cost(x, y, amount) : null,
    fmt = rupees.format;
  const end = result && (fixed ? result.power : result.later),
    delta = (end ?? 0) - amount;
  const rows =
    a < b
      ? books.map((s) => {
          const { x, y, change } = compare(s, a, b);
          return {
            indicator: s.code,
            from: a,
            to: b,
            first_period: x?.period,
            last_period: y?.period,
            first: x?.value,
            last: y?.value,
            unit: x?.unit ?? y?.unit,
            first_yoy_pct: x ? annual(s, x) : null,
            last_yoy_pct: y ? annual(s, y) : null,
            change_pct: change,
            first_kind: x?.kind,
            last_kind: y?.kind,
            first_release: x?.release,
            last_release: y?.release,
            rupees: s === c && result ? amount : null,
            equivalent_cost: s === c && result ? result.later : null,
            real_value: s === c && result ? result.power : null,
          };
        })
      : [];
  return (
    <section id="money" className="econMoney">
      <h2>What happened to your money?</h2>
      <p>See how changing prices affected what your money could buy.</p>
      <div className="econSplit">
        <div>
          <label>
            Starting amount (₹)
            <input
              autoComplete="off"
              inputMode="decimal"
              value={input}
              aria-describedby="moneyHelp"
              aria-invalid={!Number.isFinite(amount)}
              onBlur={() => mark(true)}
              onFocus={() => mark(false)}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <small id="moneyHelp">
            ₹0 to ₹1,00,00,00,000 · Up to six decimals · Stays in this tab
          </small>
          <div className="econLine">
            {[100, 500, 1000, 5000, 10000].map((v) => (
              <button
                key={v}
                aria-pressed={v === amount}
                onClick={() => set(String(v))}
              >
                ₹{show(v)}
              </button>
            ))}
            <button
              onClick={() => {
                set("1000");
                toggle(false);
              }}
            >
              Reset
            </button>
          </div>
          <details>
            <summary>How is this calculated?</summary>
            <p>Later cost = amount × later CPI ÷ earlier CPI.</p>
            <p>Earlier purchasing power = amount × earlier CPI ÷ later CPI.</p>
            <p>Total price change = ((later CPI ÷ earlier CPI) − 1) × 100.</p>
            <p>
              CPI tracks average prices. Individual households buy different
              things. Displayed amounts are rounded to paise.
            </p>
          </details>
          <Export
            name="historical-comparison"
            rows={rows}
            history
            method="Cumulative level changes and calculated annual changes. Later cost uses later CPI divided by earlier CPI. Purchasing power uses the inverse."
          />
        </div>
        <div className="econPanel">
          <div>
            {["Same basket", "Same money"].map((t, i) => (
              <button
                key={t}
                aria-pressed={fixed === !!i}
                onClick={() => toggle(!!i)}
              >
                {t}
              </button>
            ))}
          </div>
          {result && end !== null ? (
            <>
              <div className="econIcons">
                {[amount, end].map((v, i) => (
                  <div key={i}>
                    <Icon name={fixed ? "Consumer" : "Basket"} />
                    {date("cpi", i ? b : a)}
                    <strong>{fmt(v)}</strong>
                  </div>
                ))}
              </div>
              <p aria-live="polite">
                {fixed
                  ? "Your " +
                    fmt(amount) +
                    " still has the same face value. In " +
                    date("cpi", b) +
                    " it buys what " +
                    fmt(end) +
                    " bought in " +
                    date("cpi", a) +
                    "."
                  : "A basket costing " +
                    fmt(amount) +
                    " in " +
                    date("cpi", a) +
                    " would cost about " +
                    fmt(end) +
                    " in " +
                    date("cpi", b) +
                    "."}
              </p>
              <b>
                {delta === 0
                  ? "No difference"
                  : fmt(Math.abs(delta)) + (delta > 0 ? " more" : " less")}{" "}
                · Average prices{" "}
                {result.change === 0
                  ? "unchanged"
                  : (result.change > 0 ? "up " : "down ") +
                    show(Math.abs(result.change)) +
                    "%"}
              </b>
            </>
          ) : (
            <p role="status">
              {!Number.isFinite(amount)
                ? blur
                  ? "Enter a valid amount without commas."
                  : "Enter an amount to compare."
                : "Choose two months with comparable CPI in Economic Time Travel."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
