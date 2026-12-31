import { useState } from "react";
import { shift, type Code } from "@/components/research/math";
import { Example } from "./examples";
import { Chart } from "./chart";
import { rate, date, pct, measures, titles, type Book } from "./model";
import { show } from "../life/math";

export const topics = {
  gdp: [
    "Gross Domestic Product (GDP)",
    "The value of goods and services produced in India.",
    "Explore GDP",
  ],
  cpi: [
    "Consumer Price Index (CPI)",
    "Tracks how prices change for goods and services that households commonly buy.",
    "Explore consumer prices",
  ],
  wpi: [
    "Wholesale Price Index (WPI)",
    "Tracks changes in the wholesale prices of goods.",
    "Explore wholesale prices",
  ],
  iip: [
    "Index of Industrial Production (IIP)",
    "Tracks changes in India’s industrial output.",
    "Explore industrial production",
  ],
};
function Lead({ s }: { s: Book }) {
  const k = s.code,
    [name, meaning, action] = topics[k];
  const [years, range] = useState(0),
    [level, toggle] = useState(false),
    [index, select] = useState(-1);
  const levels = s.history.filter((o) => o.kind === "official current");
  const first = levels.findIndex((o) => rate(s, o) !== null);
  const current = level || first < 0 ? levels : levels.slice(first),
    end = current.at(-1)?.period;
  const list =
    years && end
      ? current.filter((o) => o.period >= shift(end, -12 * years))
      : current;
  const x = list[index] ?? list.at(-1),
    r = rate(s, x);
  const subject = {
    gdp: "India’s output after adjusting for prices",
    cpi: "Average consumer prices",
    wpi: "Wholesale prices",
    iip: "Industrial production",
  }[k];
  return (
    <div className="econLead" data-code={k}>
      <div>
        <h3>{name}</h3>
        <p>{meaning}</p>
        {x ? (
          <>
            <div className="econMetric">
              <strong>{r === null ? "—" : pct(r)}</strong>
              <div>
                <b>{measures[k]}</b>
                <br />
                {x === current.at(-1) ? "Latest" : "Historical"} ·{" "}
                {date(k, x.period)}
              </div>
            </div>
            <p>
              {r === null
                ? "Annual change unavailable."
                : subject +
                  (r === 0
                    ? " held steady"
                    : r > 0
                      ? " rose " + pct(r)
                      : " fell " + show(-r) + "%") +
                  " compared with " +
                  date(k, shift(x.period, -12)) +
                  "."}
            </p>
            {r !== null && (
              <small>
                {s.rates[x.period] != null
                  ? "Published annual rate"
                  : "Calculated from published figures"}
              </small>
            )}
            <Example k={k} r={r} />
          </>
        ) : (
          <p role="alert">Verified data unavailable for {k.toUpperCase()}.</p>
        )}
        <a className="econAction" href={"/indicators/" + k}>
          {action} →
        </a>
      </div>
      {x && (
        <div className="econPanel">
          <div className="econLine">
            <select
              aria-label="Measurement"
              value={level ? "level" : "rate"}
              onChange={(e) => {
                toggle(e.target.value === "level");
                select(-1);
                range(0);
              }}
            >
              <option value="rate">Annual change (%)</option>
              <option value="level">
                {k === "gdp" ? "GDP value" : "Index value"}
              </option>
            </select>
            <div>
              {[1, 3, 5, 0]
                .filter(
                  (y) =>
                    !y ||
                    current[0].period <=
                      shift(current[current.length - 1].period, -12 * y),
                )
                .map((y) => (
                  <button
                    key={y}
                    aria-pressed={years === y}
                    onClick={() => {
                      range(y);
                      select(-1);
                    }}
                  >
                    {y ? y + "Y" : "All"}
                  </button>
                ))}
            </div>
          </div>
          <Chart
            s={s}
            list={list}
            index={index < list.length ? index : -1}
            select={select}
            level={level}
          />
        </div>
      )}
    </div>
  );
}
export function Today({ books, initial }: { books: Book[]; initial: Code }) {
  const [code, pick] = useState(initial);
  return (
    <section>
      <h2>India’s Economy Today</h2>
      <div className="econTabs" role="group" aria-label="Economic indicators">
        {books.map(({ code: k }) => (
          <button
            key={k}
            aria-label={k.toUpperCase() + " · " + titles[k]}
            data-code={k}
            aria-pressed={k === code}
            onClick={() => pick(k)}
          >
            {k.toUpperCase()}
            <span> · {titles[k]}</span>
          </button>
        ))}
      </div>
      <span className="sr-only" role="status">
        {topics[code][0]} selected
      </span>
      <Lead key={code} s={books.find((s) => s.code === code)!} />
    </section>
  );
}
