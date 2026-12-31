import { date, pct, rates, measures, type Book } from "./model";
export function Briefing({ books }: { books: Book[] }) {
  const rows = books.map((s) => ({ s, ...rates(s) }));
  return (
    <section id="briefing">
      <h2>The 30-second briefing</h2>
      <p>
        Annual rates in two consecutive periods. GDP is quarterly. The other
        readings are monthly.
      </p>
      {rows.map(({ s, x, p, r, prior, line }) => (
        <div key={s.code} className="econRow" data-code={s.code}>
          <b>
            {measures[s.code].slice(7)}
            <small>
              {s.code === "wpi" ||
              (x && s.rates[x.period] == null) ||
              (p && s.rates[p.period] == null)
                ? "Includes calculated rates"
                : "Published rates"}
            </small>
          </b>
          <div>
            <strong>{pct(prior)}</strong>
            <small>
              {p ? date(s.code, p.period) : "No previous period"}
              {p &&
              s.revisions.some(
                (o) => o.period === p.period && o.value !== p.value,
              )
                ? " · revised"
                : ""}
            </small>
          </div>
          <span aria-hidden="true">
            {prior === null || r === null
              ? "·"
              : r === prior
                ? "→"
                : r > prior
                  ? "↗"
                  : "↘"}
          </span>
          <div>
            <strong>{pct(r)}</strong>
            <small>{x ? date(s.code, x.period) : "No latest period"}</small>
          </div>
          <p>{line}</p>
        </div>
      ))}
      <div className="econNote">
        <h3>The bigger picture</h3>
        <p>
          {rows
            .filter((o) => o.r !== null)
            .slice(0, 3)
            .map(
              ({ s, r }) =>
                ({
                  gdp: "Real output",
                  cpi: "Household prices",
                  wpi: "Wholesale prices",
                  iip: "Industrial output",
                })[s.code] +
                (r === 0
                  ? " were unchanged."
                  : r! > 0
                    ? " rose year on year."
                    : " fell year on year."),
            )
            .join(" ") || "No comparable annual readings are available."}
        </p>
      </div>
    </section>
  );
}
