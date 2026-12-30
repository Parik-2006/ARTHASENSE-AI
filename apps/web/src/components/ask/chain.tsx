import { useState } from "react";
const steps = [
  ["Fuel", "Transport firms may face higher operating costs. Fuel contracts can delay the effect."],
  ["Freight", "A supplier may pass on some delivery costs or absorb them in margins."],
  ["Wholesale", "Retailers may face higher goods prices. Competition and inventories affect final prices."],
  [
    "Household basket",
    "CPI weights household purchases differently from WPI. Some costs may never reach the retail basket.",
  ],
  ["Buying power", "If the same basket costs more and cash income stays fixed, that income buys less."],
];
export function Chain() {
  const [index, choose] = useState(0);
  return (
    <details>
      <summary>Economic Chain Reaction · How the economy connects</summary>
      <p>Explore a possible path. Select each link to see what could change.</p>
      <div className="actions">
        {steps.map(([label], i) => (
          <button key={label} aria-pressed={i === index} onClick={() => choose(i)}>
            {i + 1} · {label}
          </button>
        ))}
      </div>
      <div className="request" aria-live="polite">
        {steps[index][1]}
      </div>
      <p>Illustration only. No measured pass-through, timing or cause is established for this reading.</p>
    </details>
  );
}
