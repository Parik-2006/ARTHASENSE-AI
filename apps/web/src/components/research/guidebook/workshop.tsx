"use client";
import { useState } from "react";
import { type Data, fmt } from "../math";
import { useChoice } from "../ui";
import { Journey } from "./journey";
import { Numbers, Errors, RangeLesson } from "./numbers";
import { Replay } from "./replay";
import { eligible, baseline } from "./evidence";
import { library } from "./models";
const topics = [
  "Inside ArthaSense",
  "Play with the numbers",
  "Backtesting",
  "Learning playground",
];
export function Workshop({ data }: { data?: Data }) {
  const { q, change } = useChoice();
  const index = Math.max(
    0,
    ["inside", "math", "backtest", "learn"].indexOf(
      q.get("lesson") ?? "inside",
    ),
  );
  return (
    <section className="book life" id="workshop">
      <div className="row tabs">
        {topics.map((t, j) => (
          <button
            key={t}
            aria-pressed={index === j}
            onClick={() =>
              change({ lesson: ["inside", "math", "backtest", "learn"][j] })
            }
          >
            {t}
          </button>
        ))}
        <a href="#research-notes">Technical notes ↓</a>
      </div>
      {index === 1 ? (
        <Numbers />
      ) : index === 3 ? (
        <Play data={data} />
      ) : !data ? (
        <p>
          Verified data unavailable. Try the local number illustrations or retry
          below.
        </p>
      ) : index === 2 ? (
        <Replay {...data} />
      ) : (
        <Journey {...data} />
      )}
    </section>
  );
}
function Play({ data }: { data?: Data }) {
  const [k, set] = useState(0),
    [id, again] = useState(0);
  return (
    <>
      <div className="tagline">
        Short exercises · illustrative unless marked as stored
      </div>
      <div className="row">
        {[
          "Inflation quiz",
          "Who was closer?",
          "Find the outlier",
          "Future leakage",
          "Widen the range",
          "Simple model surprise",
        ].map((x, j) => (
          <button key={x} aria-pressed={k === j} onClick={() => set(j)}>
            {x}
          </button>
        ))}
      </div>
      <div key={k + "-" + id}>
        {k === 2 ? (
          <Errors />
        ) : k === 4 ? (
          <RangeLesson />
        ) : k === 3 ? (
          <Leak />
        ) : (
          <Quiz data={data} k={k} />
        )}
      </div>
      <div className="row">
        <button onClick={() => again(id + 1)}>Reset activity</button>
        <a href="/forecasting/challenge">Try the historical challenge →</a>
      </div>
    </>
  );
}
function Quiz({ data, k }: { data?: Data; k: number }) {
  const [i, move] = useState(0),
    [answer, set] = useState("");
  const a = 100 + 20 * (i % 4),
    b = a * [1.05, 0.9, 1, 1.2][i % 4];
  const runs = data?.runs ?? [];
  const pairs =
    data && k !== 0
      ? runs
          .filter(
            (r) =>
              ["rf", "xgboost", "ets", "arima"].includes(r.model) &&
              eligible(r, data.code),
          )
          .flatMap((r) => {
            const base = baseline(r, runs, data.code);
            return base
              ? r.rows.flatMap((p, j) =>
                  k === 5 && Math.abs(base.rows[j].error!) >= Math.abs(p.error!)
                    ? []
                    : [{ r, p, ref: base.rows[j] }],
                )
              : [];
          })
      : [];
  const pair = pairs[i % pairs.length];
  if (k !== 0 && !pair)
    return <p>No matched example for this indicator. Try CPI.</p>;
  const ea = k ? Math.abs(pair.p.error!) : 0,
    eb = k ? Math.abs(pair.ref.error!) : 0;
  const correct =
    k === 0
      ? ["5%", "−10%", "0%", "20%"][i % 4]
      : Math.abs(ea - eb) < 1e-9
        ? "Tie"
        : ea < eb
          ? "A"
          : "B";
  return (
    <div className="folio">
      <h2>
        {k === 0
          ? "What was the price change?"
          : k === 5
            ? "Can repeating the last level win?"
            : "Which estimate came closer?"}
      </h2>
      {k === 0 ? (
        <p>
          The index moves from {a} to {fmt(b)}.
        </p>
      ) : (
        <>
          <div className="tagline">
            Stored example · {data!.code.toUpperCase()} · {pair.p.target} · run
            #{pair.r.id}
          </div>
          <p>
            Actual {fmt(pair.p.actual)} · A {library[pair.r.model]?.[0]}{" "}
            {fmt(pair.p.prediction)} · B Naive {fmt(pair.ref.prediction)}
          </p>
          {k === 5 && (
            <p>
              Intentionally selected baseline wins. A single target cannot
              establish a ranking.
            </p>
          )}
        </>
      )}
      <div className="row">
        {(k === 0 ? ["0%", "5%", "20%", "−10%"] : ["A", "B", "Tie"]).map(
          (x) => (
            <button key={x} aria-pressed={x === answer} onClick={() => set(x)}>
              {x}
            </button>
          ),
        )}
      </div>
      <p role="status">
        {answer && (
          <>
            {answer === correct ? "Yes. " : "Check the arithmetic. "}
            {k === 0
              ? "(" + fmt(b) + " − " + a + ") / " + a + " × 100 = " + correct
              : "Absolute misses · A " +
                fmt(ea) +
                " and B " +
                fmt(eb) +
                ". Result · " +
                correct +
                ". Compare unrounded distances."}
          </>
        )}
      </p>
      <button
        onClick={() => {
          move(i + 1);
          set("");
        }}
      >
        Try another example
      </button>
    </div>
  );
}
function Leak() {
  const [date, select] = useState(0),
    [bad, toggle] = useState(false);
  return (
    <div className="folio">
      <h2>Can a model see the future?</h2>
      <p>
        Illustration · a January index is first published in February at 100,
        then revised in April to 102.
      </p>
      <div className="row">
        {["January", "February", "April"].map((x, j) => (
          <button key={x} aria-pressed={j === date} onClick={() => select(j)}>
            {x}
          </button>
        ))}
      </div>
      <label>
        <input type="checkbox" checked={bad} onChange={() => toggle(!bad)} />{" "}
        Leak the final value into earlier dates
      </label>
      <div role="status" className="datum">
        {bad && date < 2
          ? "Invalid · 102 was not known yet."
          : date === 0
            ? "No January publication yet."
            : date === 1
              ? "100 · initial release"
              : "102 · revised release"}
      </div>
      <p>
        At each cutoff, exclude future targets, late publications and later
        revisions. Fitting preprocessing on future rows also leaks information.
        A revised archive can differ from an as-of snapshot even with a correct
        training split.
      </p>
      <a href="/intelligence#revisions">See captured revisions →</a>
    </div>
  );
}
