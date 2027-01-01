import { useState } from "react";
import type { Code } from "@/components/research/math";
import { rupees } from "./model";
const icons = {
  Agriculture:
    "M24 43V11M24 27Q8 26 8 10Q24 12 24 27M24 36Q41 34 41 19Q24 21 24 36M7 43Q24 35 41 43",
  Manufacturing:
    "M4 42V22L17 15V22L30 15V22H34L35 5H41L43 42ZM10 30H14V35H10ZM21 30H25V35H21ZM32 30H36V35H32Z",
  Services: "M5 38H43M9 34V9H39V34ZM14 26L21 19L26 22L34 14M20 34V37M28 34V37",
  Basket:
    "M4 21H44L39 41H10ZM15 27L17 35M24 27V35M33 27L31 35M11 21L7 8Q11 3 15 8L21 21M21 21Q20 11 28 14Q39 9 38 21M29 14L32 7",
  Producer: "M4 42V22L17 15V22L30 15V22H34L35 5H41L43 42ZM12 42V30H24V42",
  Wholesaler: "M4 42V16L24 5L44 16V42ZM11 42V22H37V42M11 28H37M11 34H37",
  Retailer:
    "M8 41V21M40 21V41H8M4 20L9 7H39L44 20Q39 28 34 20Q29 28 24 20Q19 28 14 20Q9 28 4 20M18 41V29H29V41",
  Consumer:
    "M8 39V33Q8 23 20 23Q27 23 29 27M13 12A7 7 0 1 0 27 12A7 7 0 1 0 13 12M25 30H43V43H25ZM30 30Q34 19 38 30",
  Mining:
    "M6 42L18 18L24 28L31 23L43 42ZM14 42L20 32L26 42M21 5Q36 4 40 19M33 9L23 20",
  Electricity: "M28 4L9 27H22L19 44L39 19H26Z",
};
export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg width="44" height="44" viewBox="0 0 48 48" aria-hidden="true">
      <path
        d={icons[name]}
        fill="currentColor"
        fillOpacity=".07"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
const chain = ["Producer", "Wholesaler", "Retailer", "Consumer"] as const;
const actions = [
  "Makes or supplies the product.",
  "Buys and distributes goods in bulk.",
  "Sells goods to customers.",
  "Buys the final product.",
];
export function Example({ k, r }: { k: Code; r: number | null }) {
  const [stage, set] = useState(0);
  if (k === "cpi") {
    if (r === null)
      return <p>We need an annual rate to illustrate the basket.</p>;
    const diff = (1000 * r) / 100;
    return (
      <>
        <div className="econIcons">
          {[1000, 1000 + diff].map((v, i) => (
            <div key={i}>
              <Icon name="Basket" />
              {i ? "Selected period" : "A year earlier"}
              <b>{rupees.format(v)}</b>
            </div>
          ))}
        </div>
        <p>
          {diff
            ? rupees.format(Math.abs(diff)) + (diff > 0 ? " more" : " less")
            : "Same cost"}{" "}
          for the same illustrative basket at average inflation. Your spending
          mix may differ.
        </p>
      </>
    );
  }
  if (k === "wpi")
    return (
      <>
        <div className="econIcons">
          {chain.map((name, i) => (
            <button
              key={name}
              aria-pressed={stage === i}
              onClick={() => set(i)}
            >
              <Icon name={name} />
              {name}
            </button>
          ))}
        </div>
        <p aria-live="polite">
          {chain[stage]} · {actions[stage]}
        </p>
        <p>
          Goods may pass from producer to wholesaler to retailer to consumer.
          Transport, taxes, services and margins can make retail prices move
          differently.
        </p>
      </>
    );
  const names =
    k === "gdp"
      ? (["Agriculture", "Manufacturing", "Services"] as const)
      : (["Manufacturing", "Mining", "Electricity"] as const);
  return (
    <>
      <div className="econIcons">
        {names.map((name, i) => (
          <div key={name}>
            <Icon name={name} />
            <b>{name}</b>
            {
              (k === "gdp"
                ? ["Growing crops", "Making goods", "Transport & banking"]
                : ["Factory goods", "Extracted materials", "Power generated"])[
                i
              ]
            }
          </div>
        ))}
      </div>
      <p>
        {k === "gdp"
          ? "These activities can contribute to growth. A growing economy doesn’t guarantee higher income for everyone."
          : "Individual industries can move differently. Agriculture and most services are measured separately."}
      </p>
    </>
  );
}
