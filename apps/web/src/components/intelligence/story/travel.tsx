import { useMemo, useState } from "react";
import { shift, type Code } from "@/components/research/math";
import { labels, show } from "../life/math";
import { Chart, Evidence } from "./chart";
import { download } from "@/components/research/math";
import { annual } from "../life/math";
import { Money } from "./money";
import { compare, date, pct, type Book } from "./model";
function History({ row }: { row: ReturnType<typeof compare> }) {
  const { s, x, y, change } = row,
    k = s.code;
  const [i, set] = useState(-1);
  if (!x || !y || change === null)
    return (
      <p role="status">
        Choose two distinct periods with matching {k.toUpperCase()} data.
      </p>
    );
  const list = s.history.filter(
    (o) => o.period >= x.period && o.period <= y.period,
  );
  return (
    <div data-code={k}>
      <h3>
        {labels[k]} · {pct(change)} overall
      </h3>
      <Chart s={s} list={list} index={i} select={set} level history />
      <p>
        {labels[k]}{" "}
        {change === 0
          ? "held steady"
          : (change > 0 ? "increased" : "decreased") +
            " by about " +
            pct(Math.abs(change))}{" "}
        between {date(k, x.period)} and {date(k, y.period)}.
      </p>
      <details>
        <summary>View calculations and sources</summary>
        <p>
          Overall change = ({y.value} ÷ {x.value} − 1) × 100. Annual change uses
          the same period a year earlier. A base year sets the reference for
          each series.
        </p>
        <p>
          Official back series are published historical values. Derived linked
          history adjusts earlier figures with linking factors. Later revisions
          may be included.
        </p>
        {[x, y, list[i]]
          .filter((o, j, a) => o && a.indexOf(o) === j)
          .map((o) => (
            <Evidence key={o.period} s={s} x={o} />
          ))}
        <button
          onClick={() =>
            download(
              k + "-history",
              list.map((o) => ({
                indicator: k,
                period: o.period,
                level: o.value,
                unit: o.unit,
                original: s.originals[o.period]?.[0] ?? o.value,
                original_base: s.originals[o.period]?.[1] ?? o.base,
                divisor: s.originals[o.period]?.[2],
                kind: o.kind,
                published_rate: s.rates[o.period],
                derived_rate: annual(s, o),
                release: o.release,
                published: o.published,
                source: o.source,
              })),
            )
          }
        >
          Download chart CSV
        </button>{" "}
        <a href="/intelligence/research#revisions">
          Updated figures and earlier releases →
        </a>
      </details>
    </div>
  );
}
export function Travel({ books }: { books: Book[] }) {
  const dates = useMemo(
    () =>
      Array.from(
        new Set(books.flatMap((s) => s.history.map((o) => o.period))),
      ).sort(),
    [books],
  );
  const end = dates.at(-1) ?? "",
    start = dates[Math.max(0, dates.length - 61)] ?? "";
  const [pair, choose] = useState<[string, string] | null>(null),
    [code, pick] = useState<Code>("cpi");
  const [a, b] = pair ?? [start, end];
  const rows = books.map((s) => compare(s, a, b)),
    g = rows[0].s.history;
  const valid = !!a && a < b && dates.includes(a) && dates.includes(b);
  function control(from: boolean) {
    const key = from ? "From" : "To",
      v = from ? a : b,
      j = dates.indexOf(v);
    function move(d: string) {
      choose(from ? [d, b] : [a, d]);
    }
    return (
      <div>
        <b>{key}</b>
        <div>
          <button
            aria-label={"Previous " + key + " month"}
            disabled={j < 1}
            onClick={() => move(dates[j - 1])}
          >
            ‹
          </button>
          <select
            aria-label={key}
            value={v}
            onChange={(e) => move(e.target.value)}
          >
            {dates.map((d) => (
              <option key={d} value={d}>
                {date("cpi", d)}
              </option>
            ))}
          </select>
          <button
            aria-label={"Next " + key + " month"}
            disabled={j < 0 || j >= dates.length - 1}
            onClick={() => move(dates[j + 1])}
          >
            ›
          </button>
        </div>
      </div>
    );
  }
  return (
    <>
      <section id="travel">
        <h2>Economic Time Travel</h2>
        <p>Choose two dates and discover how India’s economy changed.</p>
        {dates.length > 1 ? (
          <>
            <div className="econLine">
              {[1, 3, 5, 10]
                .filter((y) => dates.includes(shift(end, -12 * y)))
                .map((y) => (
                  <button
                    key={y}
                    aria-pressed={a === shift(end, -12 * y) && b === end}
                    onClick={() => choose([shift(end, -12 * y), end])}
                  >
                    {y} year{y > 1 ? "s" : ""}
                  </button>
                ))}
              <button onClick={() => choose([a, end])}>Latest</button>
              <button
                onClick={() => {
                  choose(null);
                  pick("cpi");
                }}
              >
                Reset
              </button>
            </div>
            <div className="econDates">
              {control(true)}
              {control(false)}
            </div>
            {!valid ? (
              <p role="alert">
                Choose an available From date earlier than the To date.
              </p>
            ) : (
              <div className="econSplit">
                <div>
                  <p>
                    Each row compares one indicator across your dates. Change
                    covers the entire period.
                  </p>
                  <table>
                    <caption className="sr-only">
                      Cumulative change by indicator
                    </caption>
                    <thead>
                      <tr>
                        <th>Indicator</th>
                        <th>From</th>
                        <th>To</th>
                        <th>Change</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(({ s, x, y, change }) => (
                        <tr key={s.code}>
                          <th scope="row">
                            <button
                              aria-pressed={code === s.code}
                              onClick={() => pick(s.code)}
                            >
                              {s.code.toUpperCase()}
                            </button>
                            <small>
                              {s.code === "gdp" ? "₹ crore" : "Index"}
                            </small>
                          </th>
                          <td>{show(x?.value ?? null)}</td>
                          <td>{show(y?.value ?? null)}</td>
                          <td>
                            {change === null
                              ? "—"
                              : (change > 0 ? "+" : "") + pct(change)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <small>
                    Choose a row’s indicator to see its chart. GDP uses the
                    quarter containing each month. A dash means no compatible
                    comparison or reading.
                  </small>
                  {rows[0].change === null && (
                    <p>
                      GDP needs two different quarters.
                      {g.length > 0 &&
                        " Coverage starts in " +
                          date("gdp", g[0].period) +
                          "."}{" "}
                      {g.length > 1 && (
                        <button
                          onClick={() => {
                            choose([g[0].period, g[g.length - 1].period]);
                            pick("gdp");
                          }}
                        >
                          Choose available GDP dates
                        </button>
                      )}
                    </p>
                  )}
                  <details>
                    <summary>What is an index?</summary>An index tracks change
                    over time. A rise from 100 to 120 represents a 20% increase.
                  </details>
                  <small>
                    Older figures may be adjusted to the current base. Includes
                    available revisions.
                  </small>
                </div>
                <History
                  key={code + a + b}
                  row={rows.find((o) => o.s.code === code)!}
                />
              </div>
            )}
          </>
        ) : (
          <p>Historical comparison unavailable.</p>
        )}
      </section>
      <Money books={books} a={valid ? a : ""} b={valid ? b : ""} />
    </>
  );
}
