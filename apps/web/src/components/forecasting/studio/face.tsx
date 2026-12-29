"use client";
import { useState } from "react";
import { monthLabel, type ComparisonGroup } from "@/lib/forecasting";
import { fmt } from "@/components/research/math";
import { replay } from "./actions";
import { tolerance, name } from "./rules";
import { Trace } from "./spark";
type SetData = NonNullable<Awaited<ReturnType<typeof replay>>>;
export function Face({ group: g }: { group: ComparisonGroup }) {
  const [a, A] = useState(
    g.models.find((m) => m.model === "xgboost")?.run_id ?? g.models[0].run_id,
  );
  const [b, B] = useState(
    g.models.find((m) => m.model === "naive")?.run_id ??
      g.models.at(-1)!.run_id,
  );
  const [data, set] = useState<SetData>(),
    [i, pick] = useState(0),
    [phase, show] = useState(0),
    [busy, wait] = useState(false),
    [error, fail] = useState(false),
    [recent, limit] = useState(false);
  const label = (id: number) =>
    name(g.models.find((m) => m.run_id === id)!.model);
  const reset = () => {
    set(undefined);
    show(0);
    pick(0);
    fail(false);
    limit(false);
  };
  if (!g.rankable || g.indicator === "gdp")
    return (
      <p className="studio paper">
        Too few matched tests for a ranked face-off. Explore the indicative
        evidence below or choose CPI.
      </p>
    );
  const rows = data?.points.slice(recent ? -12 : 0) ?? [],
    p = rows[i];
  const diff = (r: typeof p) =>
    Math.abs(r.a - r.actual) - Math.abs(r.b - r.actual);
  const t = tolerance(g.indicator);
  const wins = rows.filter((r) => diff(r) < -t).length,
    losses = rows.filter((r) => diff(r) > t).length;
  const move = (v: number) => {
    pick(v);
    show(0);
  };
  const avg = (f: (r: typeof p) => number) =>
    rows.reduce((s, r) => s + f(r), 0) / rows.length;
  const naive = rows.every((r) => r.naive != null)
    ? avg((r) => Math.abs(r.naive! - r.actual))
    : 0;
  return (
    <section className="studio paper" id="face">
      <div className="eyeline">
        Historical replay · {g.n_origins} common origins · latest vintage
      </div>
      <h2>Model Face-Off</h2>
      <p>
        Two methods, the same starting point. Which came closer to the recorded
        index? Compare misses only where both methods predicted the same target
        from the same date.
      </p>
      <div className="fline selectors">
        {[a, b].map((v, j) => (
          <label key={j}>
            Model {j ? "B" : "A"}
            <select
              disabled={busy}
              value={v}
              onChange={(e) => {
                reset();
                (j ? B : A)(+e.target.value);
              }}
            >
              {g.models.map((m) => (
                <option
                  key={m.run_id}
                  value={m.run_id}
                  disabled={m.run_id === (j ? a : b)}
                >
                  {name(m.model)}
                </option>
              ))}
            </select>
          </label>
        ))}
        {!data && (
          <button
            className="primary"
            disabled={busy || a === b}
            onClick={async () => {
              wait(true);
              fail(false);
              try {
                const x = await replay(g.indicator, a, b);
                if (x) set(x);
                else fail(true);
              } catch {
                fail(true);
              } finally {
                wait(false);
              }
            }}
          >
            {busy ? "Checking matches…" : "Start face-off"}
          </button>
        )}
        {data && (
          <label>
            Target month
            <select value={i} onChange={(e) => move(+e.target.value)}>
              {rows.map((r, j) => (
                <option key={r.origin} value={j}>
                  {monthLabel(r.target)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {error && (
        <p role="alert">
          Matching evidence unavailable. Choose another pair or retry.
        </p>
      )}
      {data && p && (
        <div className="pair">
          <Trace
            key={p.origin}
            origin={p.origin}
            target={p.target}
            data={data.history.filter((r) => r.date <= p.origin).slice(-14)}
            marks={
              phase
                ? [
                    { label: label(a), value: p.a },
                    { label: label(b), value: p.b },
                    ...(phase === 2
                      ? [{ label: "Actual", value: p.actual }]
                      : []),
                  ]
                : []
            }
          />
          <div>
            <p>
              {monthLabel(p.origin)} → {monthLabel(p.target)} · {g.horizon}{" "}
              months ahead · index points
            </p>
            {phase < 2 ? (
              <button className="primary" onClick={() => show(phase + 1)}>
                {phase ? "Reveal what happened" : "Reveal predictions"}
              </button>
            ) : (
              <div className="reveal">
                <h3>
                  {Math.abs(diff(p)) <= t
                    ? "Effectively tied"
                    : label(diff(p) < 0 ? a : b) + " was closer"}
                </h3>
                <p>
                  Absolute error · {label(a)} {fmt(Math.abs(p.a - p.actual))} ·{" "}
                  {label(b)} {fmt(Math.abs(p.b - p.actual))}
                </p>
              </div>
            )}
            <div className="fline">
              <button disabled={!i} onClick={() => move(i - 1)}>
                Previous
              </button>
              <button
                disabled={i === rows.length - 1}
                onClick={() => move(i + 1)}
              >
                Next example
              </button>
            </div>
            <details>
              <summary>Compare the full evidence</summary>
              {data.points.length > 12 && (
                <button
                  aria-pressed={recent}
                  onClick={() => {
                    limit(!recent);
                    move(0);
                  }}
                >
                  Last 12 tests
                </button>
              )}
              <p>
                {rows.length} matched tests · {data.suite} ·{" "}
                {rows.length - wins - losses} ties within {t} points
              </p>
              {(["a", "b"] as const).map((k, j) => {
                const mae = avg((r) => Math.abs(r[k] - r.actual));
                return (
                  <p key={k}>
                    <b>{label(j ? b : a)}</b> · closer {j ? losses : wins} times
                    · mean absolute error {fmt(mae)} · signed bias{" "}
                    {fmt(avg((r) => r[k] - r.actual))} points{" "}
                    {naive > 0 &&
                      " · " +
                        fmt((1 - mae / naive) * 100) +
                        "% error reduction vs naive"}
                  </p>
                );
              })}
              <small>
                Past performance does not establish future superiority.
              </small>
            </details>
          </div>
        </div>
      )}
    </section>
  );
}
