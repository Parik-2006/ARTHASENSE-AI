"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { discovery, reveal } from "../forecasting/studio/actions";
import { directions, tolerance, name } from "../forecasting/studio/rules";
import { indiaDay, untilTomorrow } from "./daily";
import { period, labels } from "../intelligence/life/math";

export function Discovery() {
  const [day, set] = useState<number>();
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
    <article className="discovery">
      <div className="kicker">Daily discovery · India</div>
      <h2>Which way did it move?</h2>
      <Round key={day} />
    </article>
  );
}
function Round() {
  const [q, ask] = useState<Awaited<ReturnType<typeof discovery>>>();
  const [answer, set] = useState<Awaited<ReturnType<typeof reveal>>>();
  const [busy, work] = useState(false),
    lock = useRef(false);
  async function play(guess?: string) {
    if (lock.current || answer) return;
    lock.current = true;
    work(true);
    try {
      if (q && guess) set(await reveal(q.spec, q.key, "direction", guess));
      else ask(await discovery());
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
      <p>
        Guess the next month from revised history. This is a practice round,
        separate from your score.
      </p>
      {q ? (
        <>
          <p>
            <strong>
              {labels[q.spec.code]} · {q.spec.code.toUpperCase()}
            </strong>{" "}
            stood at {q.start} index points in {period(q.spec.code, q.origin)}.
            What happened in {period(q.spec.code, q.target)}?
          </p>
          <small>
            Within ±{tolerance(q.spec.code)} points counts as about the same.
          </small>
          {!answer && (
            <div className="choices">
              {directions.map((x) => (
                <button disabled={busy} key={x} onClick={() => play(x)}>
                  {x}
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <button disabled={busy} onClick={() => play()}>
          Try today’s question →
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
                {answer.observed} · {answer.actual} points.
              </strong>{" "}
              You chose “{answer.guess}”. {name(q.spec.model)} estimated{" "}
              {answer.prediction.toFixed(3)} ({answer.model}). This compares
              index levels, not annual growth.
            </p>
            <Link href="/forecasting/challenge">Take the full challenge →</Link>
          </>
        ) : null}
      </div>
    </>
  );
}
