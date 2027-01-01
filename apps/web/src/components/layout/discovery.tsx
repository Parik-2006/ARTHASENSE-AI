"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { discovery, reveal } from "../forecasting/studio/actions";
import { directions, tolerance } from "../forecasting/studio/rules";
import { indiaDay, untilTomorrow } from "./daily";
import { period, labels } from "../intelligence/life/math";

type Question = Awaited<ReturnType<typeof discovery>>;

export function Discovery({
  initial = null,
  rotate = false,
}: {
  initial?: Question;
  rotate?: boolean;
}) {
  const [day, set] = useState(initial?.day);
  useEffect(() => {
    let timer: number;
    function check() {
      clearTimeout(timer);
      const now = Date.now();
      set(indiaDay(now));
      timer = window.setTimeout(check, untilTomorrow(now) + 50);
    }
    check();
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return (
    <article className="discovery" data-tour="daily">
      <div className="kicker">Daily discovery · India</div>
      <h2>Think you know the economy?</h2>
      {rotate && day !== undefined && day % 3 !== 0 ? (
        <Concept key={day} day={day} />
      ) : (
        <Round key={day} initial={initial?.day === day ? initial : null} />
      )}
    </article>
  );
}
function Round({ initial }: { initial: Question }) {
  const [q, ask] = useState<Question | undefined>(initial ?? undefined);
  const [answer, set] = useState<Awaited<ReturnType<typeof reveal>>>();
  const [busy, work] = useState(false),
    lock = useRef(false);
  async function play(guess?: string, submittedDay?: number) {
    if (lock.current || answer) return;
    lock.current = true;
    work(true);
    try {
      if (q && guess) {
        if (q.day !== submittedDay) {
          ask(await discovery());
          return;
        }
        set(await reveal(q.spec, q.key, "direction", guess));
      } else ask(await discovery());
    } catch {
      if (q) set(null);
      else ask(null);
    } finally {
      work(false);
      lock.current = false;
    }
  }
  return (
    <>
      {q ? (
        <>
          <p>
            <strong>{labels[q.spec.code]}</strong> · Did the index rise or fall
            from {period(q.spec.code, q.origin)} to{" "}
            {period(q.spec.code, q.target)}?
          </p>
          {!answer && (
            <div className="choices">
              {directions.map((x) => (
                <button
                  disabled={busy}
                  key={x}
                  onClick={() => play(x, indiaDay(Date.now()))}
                >
                  {x === "Higher"
                    ? "Increased"
                    : x === "Lower"
                      ? "Decreased"
                      : x}
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <button disabled={busy} onClick={() => play()}>
          {q === null ? "Try again" : "Try today’s question →"}
        </button>
      )}
      <div role="status">
        {busy ? (
          "Checking the archive…"
        ) : q === null || answer === null ? (
          "Evidence unavailable. Try again."
        ) : q && answer ? (
          <>
            <p>
              <strong>
                {answer.userError === 0 ? "Correct!" : "Not quite."}
              </strong>{" "}
              The index went from {q.start} to {answer.actual} points. The
              answer was “{answer.observed.toLowerCase()}”.
            </p>
            <Link href={"/indicators/" + q.spec.code}>
              Explore {q.spec.code.toUpperCase()} →
            </Link>
            {" · "}
            <Link href="/forecasting/challenge">Try another challenge →</Link>
          </>
        ) : null}
      </div>
      <small>
        Practice only · Historical values may be revised.{" "}
        {q && (
          <>
            Changes within ±{tolerance(q.spec.code)} index points count as about
            the same.
          </>
        )}
      </small>
    </>
  );
}

const concepts = [
  [
    "Annual inflation falls from 6% to 4%. What happened to prices?",
    ["They fell", "They rose more slowly", "They stayed flat"],
    1,
    "Prices are still rising. A smaller positive rate means a slower increase.",
  ],
  [
    "What does real GDP adjust for?",
    ["Price changes", "Population", "Hours worked"],
    0,
    "Constant prices help separate changes in output from changes in prices.",
  ],
  [
    "What does the industrial production index track?",
    ["Wages", "Stock prices", "Production volume"],
    2,
    "The index covers manufacturing, mining and electricity output.",
  ],
  [
    "Your pay rises 3% and your basket costs 5% more. How much can you buy?",
    ["More", "Less", "The same"],
    1,
    "When costs grow faster than income, purchasing power falls.",
  ],
  [
    "Which measure tracks prices paid by households?",
    ["CPI", "WPI", "IIP"],
    0,
    "Consumer prices reflect household purchases. WPI measures goods at the wholesale stage.",
  ],
] as const;
function Concept({ day }: { day: number }) {
  const [answer, set] = useState<number>();
  const [question, options, correct, why] = concepts[day % concepts.length];
  return (
    <>
      <p>{question}</p>
      {answer === undefined ? (
        <div className="choices">
          {options.map((v, i) => (
            <button key={v} onClick={() => set(i)}>
              {v}
            </button>
          ))}
        </div>
      ) : (
        <div role="status">
          <p>
            <strong>{answer === correct ? "Correct!" : "Not quite."}</strong>{" "}
            {why}
          </p>
          <Link href="/forecasting/challenge">Try another challenge →</Link>
        </div>
      )}
    </>
  );
}
