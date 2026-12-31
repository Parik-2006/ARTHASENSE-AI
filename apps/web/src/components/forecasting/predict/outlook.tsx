import { names } from "../studio/rules";
import { Art, Glyph } from "./art";
import { impact } from "./meaning";
import {
  labels,
  level,
  percent,
  period,
  preview,
  link,
  duration,
  type Stock,
} from "./records";
export function Outlook({ stocks }: { stocks: Stock[] }) {
  return (
    <>
      <section className="fpIntro">
        <h1>What could India’s future look like?</h1>
        <p>
          Explore how prices, industrial production and economic growth could
          change using different forecasting models.
        </p>
        <div className="fpSteps">
          {(["choose", "explore", "compare"] as const).map((k, i) => (
            <div key={k}>
              <Glyph name={k} />
              <div>
                <b>
                  0{i + 1} · {["Choose", "Explore", "Compare"][i]}
                </b>
                <small>
                  {
                    [
                      "Select what you want to predict",
                      "Choose a model and time period",
                      "Discover how predictions differ",
                    ][i]
                  }
                </small>
              </div>
            </div>
          ))}
        </div>
        <small>
          Predictions use historical data. Actual results may differ.
        </small>
      </section>
      <section>
        <h2>What would you like to explore?</h2>
        <div className="fpCards">
          {stocks.map((s) => {
            const k = s.code,
              p = preview(s);
            const title = k === "gdp" ? "Economic growth" : labels[k];
            return (
              <a
                key={k}
                className="fpCard"
                href={p ? link(p) : "/forecasting/" + k}
              >
                <div>
                  <small>
                    {k.toUpperCase()} ·{" "}
                    {
                      {
                        cpi: "Consumer Price Index",
                        wpi: "Wholesale Price Index",
                        iip: "Index of Industrial Production",
                        gdp: "Gross Domestic Product",
                      }[k]
                    }
                  </small>
                  <h3>{title}</h3>
                  <p>
                    {
                      {
                        cpi: "How could your everyday expenses change?",
                        wpi: "Could buying goods become more expensive?",
                        iip: "Could Indian industries produce more?",
                        gdp: "How much could India’s economy produce?",
                      }[k]
                    }
                  </p>
                </div>
                <Art code={k} />
                <div>
                  {p ? (
                    <>
                      <strong>
                        {k === "gdp" ? level(k, p.value) : percent(p.change)}
                      </strong>{" "}
                      <b>by {period(k, p.target)}</b>
                      <small>
                        {p.model === "naive" ? "Reference estimate · " : ""}
                        {names[p.model]} · {duration(p.months)} from{" "}
                        {period(k, p.origin)} · {level(k, p.start)}
                      </small>
                      <p>{impact(p)}</p>
                      {p.latest > p.origin && (
                        <small>
                          A newer official reading is available. This estimate
                          uses the original {period(k, p.origin)} value.
                        </small>
                      )}
                    </>
                  ) : (
                    <p>
                      {s.failed
                        ? "Couldn’t load this series."
                        : "No pending prediction available."}
                    </p>
                  )}
                </div>
                <b>Explore {title.toLowerCase()} →</b>
              </a>
            );
          })}
        </div>
      </section>
    </>
  );
}
