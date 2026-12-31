import type { Reading } from "../life/math";
import { date, type Book } from "./model";
import { record } from "./canonical";
import { shift } from "@/components/research/math";
export const seriesNames = {
  cpi: "MoSPI · Consumer Price Index",
  wpi: "Office of the Economic Adviser · Wholesale Price Index",
  gdp: "MoSPI · National Accounts",
  iip: "MoSPI · Index of Industrial Production",
};
export function SeriesNote({
  book,
  rows,
  method,
  label = "Sources and calculations",
}: {
  book: Book;
  rows: Reading[];
  method?: string;
  label?: string;
}) {
  return (
    <details className="seriesNote">
      <summary>{label}</summary>
      <b>{seriesNames[book.code]}</b>
      {method && <p>{method}</p>}
      {rows.map((r) => {
        const v = record(book, r),
          prior = book.history.find((o) => o.period === shift(r.period, -12));
        return (
          <div
            key={r.period}
            style={{ marginBlock: 12, overflowWrap: "anywhere" }}
          >
            <strong>
              {date(book.code, r.period)} · {r.value} {r.unit}
            </strong>
            <p>
              {v.divisor ? "Linked series" : "Official"} · Base {r.base} ·{" "}
              {r.classification ?? "Status unavailable"} ·{" "}
              {v.revisions
                ? "Revised (" + v.revisions + " archived)"
                : "No earlier version recorded"}
            </p>
            {v.divisor && (
              <p>
                {v.original} on base {v.originalBase} ÷ {v.divisor}
              </p>
            )}
            {v.official !== null && <p>Official annual rate · {v.official}%</p>}
            {v.calculated !== null && prior && (
              <p>
                Calculated annual rate · ({r.value} ÷ {prior.value} − 1) × 100 ={" "}
                {v.calculated.toFixed(4)}% ·{" "}
                <Publication
                  url={prior.source}
                  text={date(book.code, prior.period)}
                />
              </p>
            )}
            <p>
              {r.published
                ? "Published " + r.published.slice(0, 10)
                : "Publication date unavailable"}{" "}
              · <Publication url={r.source} /> · {r.release}
            </p>
          </div>
        );
      })}
      <small>
        Ingestion time unavailable in this view. Where both rates exist, the
        matching official rate takes precedence.
      </small>
    </details>
  );
}
export function Publication({
  url,
  text = "View source ↗",
}: {
  url?: string | null;
  text?: string;
}) {
  const original =
    "https://api.mospi.gov.in/api/nas/getNASData?base_year=2022-23&series=Current&frequency_code=Quarterly&indicator_code=5&limit=100&page=1";
  if (url === original)
    return (
      <a
        target="_blank"
        rel="noreferrer"
        href="https://api.mospi.gov.in/api/nas/getNASData?base_year=2022-23&series=Current&frequency_code=Quarterly&indicator_code=5&Format=JSON&limit=100&page=1"
      >
        {text} (MoSPI JSON)
      </a>
    );
  return url?.startsWith("https://") ? (
    <a href={url} target="_blank" rel="noreferrer">
      {text}
    </a>
  ) : (
    <span>Direct source unavailable</span>
  );
}
