"use client";
import Link from "next/link";
import { useState } from "react";
import { project, power, number } from "@/components/research/math";
import { num } from "./pulse-data";

export function purchasing(amount: number, rate: number, years: number) {
  if (!(
    amount >= 0.01 &&
    amount <= 1e10 &&
    rate >= -50 &&
    rate <= 50 &&
    years >= 0 &&
    years <= 10 &&
    Number.isInteger(years)
  ))
    return null;
  const cost = project(amount, rate, years * 12, 12);
  const equivalent = power(amount, amount, cost)!;
  return { cost, equivalent, change: equivalent - amount };
}
const defaults = ["100000", "5", "5"];
export function Buy() {
  const [values, set] = useState(defaults);
  const [amount, rate, years] = values.map(number);
  const result = purchasing(amount, rate, years);
  const money = (v: number) =>
    v.toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    });
  return (
    <section className="home-block buy duo" id="buy" data-tour="buy">
      <div>
        <div className="kicker">Hypothetical scenario</div>
        <h2>What if inflation changes?</h2>
        <p>
          Try a constant annual rate. This is an illustration, not a forecast.
        </p>
        {[
          "Starting amount (₹)",
          "Annual inflation (%)",
          "Duration (years)",
        ].map((label, i) => {
          const min = [0.01, -50, 0][i],
            max = [1e10, 50, 10][i];
          const change = (v: string) =>
            set((old) => old.map((x, j) => (i === j ? v : x)));
          return (
            <div key={label} className="assumption">
              <label htmlFor={"buy-" + i}>{label}</label>
              {i > 0 && (
                <input
                  id={i === 1 ? "buy-rate" : "buy-years"}
                  type="range"
                  aria-label={label + " slider"}
                  min={min}
                  max={max}
                  step={i === 1 ? 0.1 : 1}
                  value={Number(values[i]) || 0}
                  onChange={(e) => change(e.target.value)}
                />
              )}
              <input
                id={"buy-" + i}
                type="number"
                min={min}
                max={max}
                step={i === 2 ? 1 : "any"}
                value={values[i]}
                onChange={(e) => change(e.target.value)}
              />
            </div>
          );
        })}
        <button onClick={() => set(defaults)}>Reset example</button>
      </div>
      {result ? (
        <div className="receipt">
          <div className="kicker">In today’s rupees</div>
          <output aria-live="polite" className="result">
            {money(result.equivalent)}
          </output>
          <p>
            What {money(amount)} held for {years}{" "}
            {years === 1 ? "year" : "years"} could buy at {num(rate, 6)}%
            inflation.
          </p>
          <p>
            Change in purchasing power{" "}
            <b>
              {result.change > 0 ? "+" : ""}
              {money(result.change)}
            </b>
          </p>
          <p>
            Future cost of today’s basket <b>{money(result.cost)}</b>
          </p>
          <div className="projection" aria-label="Purchasing power by year">
            {Array.from({ length: years + 1 }, (_, i) => {
              const v = purchasing(amount, rate, i)!.equivalent;
              return (
                <span
                  key={i}
                  title={"Year " + i + " · " + money(v)}
                  style={{
                    height:
                      (100 * v) / Math.max(amount, result.equivalent) + "%",
                  }}
                >
                  <span className="sr-only">
                    Year {i} · {money(v)}
                  </span>
                </span>
              );
            })}
          </div>
          <small>
            Purchasing power · today {years > 0 && "to year " + years}
          </small>
          <Link
            href={
              "/scenarios?indicator=cpi" +
              (years
                ? "&amount=" + amount + "&baseline=" + rate + "&years=" + years
                : "")
            }
          >
            Open Scenario Simulator ↗
          </Link>
          {years === 0 && <small>The full simulator starts at one year.</small>}
        </div>
      ) : (
        <p role="alert">
          Enter a positive amount up to ₹10 billion, a rate from −50% to 50%,
          and 0–10 whole years. Use up to six decimal places.
        </p>
      )}
    </section>
  );
}
