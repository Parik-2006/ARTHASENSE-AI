"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { discovery, reveal } from "../forecasting/studio/actions";
import { directions, tolerance } from "../forecasting/studio/rules";
import { indiaDay, untilTomorrow } from "./daily";
import { period, labels } from "../intelligence/life/math";

type Question = Awaited<ReturnType<typeof discovery>>;

export function Discovery({ initial = null }: { initial?: Question }) {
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
      <h2>Today’s 10-second challenge</h2>
      <Round key={day} initial={initial?.day === day ? initial : null} />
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
            <Link href="/forecasting/challenge">Full challenge →</Link>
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
