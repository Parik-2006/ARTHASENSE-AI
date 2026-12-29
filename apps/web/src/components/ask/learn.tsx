import { useState } from "react";
import Link from "next/link";
import { type Code } from "@/components/research/math";
import { evidence, type Collection } from "@/lib/ask/evidence";
import { Citation } from "./citation";
import { describe } from "@/lib/ask/answer";
export function Definition({ code }: { code: Code }) {
  const [student, set] = useState(false);
  const lessons = {
    gdp: "If real output rises from 100 to 105, growth is 5%. The level is 105. Which tells you the size of the economy?",
    cpi: "At an index of 110, the reference basket costs 10% more than at 100. Is that necessarily this year’s inflation?",
    wpi: "Bulk goods worth ₹100 now cost ₹105. Would a consumer paying for transport and retail services see exactly the same change?",
    iip: "Production can rise from 100 to 103 and then 104. Does slower growth mean production fell?",
  };
  return (
    <>
      <button aria-pressed={student} onClick={() => set(!student)}>
        Student example
      </button>
      {student && <p>Illustration · {lessons[code]}</p>}{" "}
      <Link href={"/indicators/" + code}>Open {code.toUpperCase()} →</Link>
    </>
  );
}
export function PricePair({ data }: { data: Collection[] }) {
  const rates = (code: Code) => data.filter((s) => s.code === code).flatMap((s) => evidence(s, "annual"));
  const wholesale = rates("wpi");
  const retail = rates("cpi").findLast((x) => wholesale.some((w) => w.period === x.period));
  const bulk = wholesale.find((x) => x.period === retail?.period);
  return retail && bulk ? (
    <>
      <p>
        Latest common month · Annual changes in different baskets. WPI uses calculated changes from published index
        levels.
      </p>
      {[retail, bulk].map((p) => (
        <div key={p.id}>
          <strong>{describe(p)}</strong>
          <Citation point={p} />
        </div>
      ))}
    </>
  ) : (
    <p>No common month with both rates.</p>
  );
}
