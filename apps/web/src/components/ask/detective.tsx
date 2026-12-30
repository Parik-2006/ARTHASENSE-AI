import { show, period } from "@/components/intelligence/life/math";
import { describe } from "@/lib/ask/answer";
import { investigate } from "@/lib/ask/detective";
import type { Evidence } from "@/lib/ask/evidence";
import { trendMatch } from "@/lib/ask/claims";
import { Citation } from "./citation";
export function Detective({ points, p, open }: { points: Evidence[]; p: Evidence; open: boolean }) {
  const match = trendMatch(points, p);
  const info = investigate(points, p);
  if (!info) return null;
  const { delta, previous, closest, next, start, n, rank, low, high, biggest } = info;
  const unit = p.metric === "level" ? p.unit : "percentage points";
  return (
    <details open={open}>
      <summary>Economic Detective · What changed?</summary>
      <h2>
        {delta === null
          ? "No adjacent reading"
          : delta === 0
            ? "No change"
            : (delta > 0 ? "Up " : "Down ") + show(Math.abs(delta), 4) + " " + unit}
      </h2>
      {previous && (
        <p>
          From {describe(previous)} to {describe(p)}.
        </p>
      )}
      <p>
        Among {n} available readings from {period(p.code, start.period)} through {period(p.code, p.period)},{" "}
        {show(rank, 1)}% were at or below this value. Gaps are excluded.
      </p>
      <p>
        Low · {describe(low)}
        <br />
        High · {describe(high)}
      </p>
      {biggest && (
        <p>
          Largest absolute move between adjacent periods ended {period(p.code, biggest.x.period)} ·{" "}
          {show(biggest.delta, 4)} {unit} signed.
        </p>
      )}
      {match && (
        <details>
          <summary>Compare three-month patterns</summary>
          <p>
            Closest of {match.n} earlier windows ended {period(p.code, match.x.period)}. Distance{" "}
            {show(match.distance, 4)} {unit} across two successive changes. Smaller means closer.
          </p>
          <p>
            Two-change standard deviation · now {show(match.now.spread, 4)}, earlier {show(match.spread, 4)} {unit}.
            Short sequences are descriptive only.
          </p>
          <Citation point={match.x} />
          {match.after && <p>After selection · {describe(match.after)}</p>}
        </details>
      )}
      <h3>Find a similar period</h3>
      {closest ? (
        <>
          <p>
            {describe(closest)} was closest by absolute difference ({show(Math.abs(closest.value - p.value), 4)} {unit}
            ). The immediately preceding period is excluded.
          </p>
          <Citation point={closest} />
          <p>
            {next ? "The next reading was " + describe(next) : "The next reading is missing."} This outcome did not
            influence selection.
          </p>
        </>
      ) : (
        <p>Too few earlier readings to match responsibly.</p>
      )}
      <p>
        These are stored vintages and may include revisions. Similarity cannot establish causes or predict a repeat.
        Category contributions and event evidence are unavailable here.
      </p>
    </details>
  );
}
