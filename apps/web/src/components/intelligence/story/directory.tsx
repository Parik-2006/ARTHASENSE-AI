"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { unpack } from "./canonical";
import { date, type Book } from "./model";
import { SeriesNote, seriesNames } from "./references";
import type { Payload } from "./load";
let pending: Promise<Book[]> | undefined,
  expiry = 0;
async function directory() {
  if (!pending || Date.now() > expiry) {
    expiry = Date.now() + 60000;
    pending = fetch("/evidence")
      .then(async (r) => {
        if (!r.ok) throw Error();
        return unpack((await r.json()) as Payload);
      })
      .catch((e) => {
        pending = undefined;
        throw e;
      });
  }
  return pending;
}
function Lookup({ book }: { book: Book }) {
  const [choice, pick] = useState("");
  const row =
    book.history.find((r) => r.period === choice) ?? book.history.at(-1);
  return (
    <div className="my-3">
      {row ? (
        <>
          <label>
            {book.code.toUpperCase()} period{" "}
            <select
              className="max-w-full rounded border border-rule bg-surface p-2"
              value={row.period}
              onChange={(e) => pick(e.target.value)}
            >
              {book.history.map((o) => (
                <option key={o.period} value={o.period}>
                  {date(book.code, o.period)}
                </option>
              ))}
            </select>
          </label>
          <SeriesNote book={book} rows={[row]} label={seriesNames[book.code]} />
        </>
      ) : (
        <p>{seriesNames[book.code]} · Evidence unavailable</p>
      )}
    </div>
  );
}
export function Directory() {
  const path = usePathname(),
    [books, set] = useState<Book[] | null>(),
    [open, toggle] = useState(false);
  if (path === "/intelligence" || path === "/design") return null;
  const code = path.split("/").at(-1);
  return (
    <details
      className="mt-6 border-t border-rule pt-3 text-sm leading-6"
      onToggle={(e) => {
        toggle(e.currentTarget.open);
        if (e.currentTarget.open) directory().then(set, () => set(null));
      }}
    >
      <summary className="cursor-pointer font-semibold">
        Economic sources and methods
      </summary>
      {open && (
        <>
          <p>
            Choose the period shown above to inspect its latest recorded
            release. Saved forecasts, exports and evaluations may use earlier
            versions. Match the release before comparing figures.
          </p>
          {path === "/" && (
            <p>
              Economic Pulse uses annual changes. Grocery examples scale a
              reference budget by the ratio of CPI levels. Weekly news links to
              the release or article on each item.
            </p>
          )}
          {path.startsWith("/forecast") && (
            <p>
              Forecast · Each model estimates a future level from observations
              available at its origin. Percentage change compares that estimate
              with its starting value. Ranges show uncertainty. See{" "}
              <a href="/report-card">evaluation results</a> and{" "}
              <a href="/methodology">model methods</a>.
            </p>
          )}
          {path === "/scenarios" && (
            <p>
              Illustrative · Salary and lifestyle scenarios use your amounts and
              assumptions. After n years a value grows by (1 + annual rate ÷
              100) raised to n. Real buying power divides nominal pay by the
              accumulated price factor.
            </p>
          )}
          {path === "/report-card" && (
            <p>
              Calculated · Forecast errors compare predictions with recorded
              outcomes for the same period and horizon. Mean absolute error
              averages the absolute differences. Pending outcomes cannot be
              scored. <a href="/methodology">Evaluation methods</a>
            </p>
          )}
          <p>
            Official levels come from the named publishers. Calculated figures
            use the displayed inputs. A linked series converts earlier levels to
            the reference base. A proxy represents a related category.
            Illustrative examples are hypothetical.{" "}
            <a href="https://www.eaindustry.nic.in/uploaded_files/wpi/WPI_PPI_Manual.pdf">
              Wholesale price manual
            </a>
          </p>
          {books === undefined
            ? "Loading sources…"
            : books === null
              ? "Sources unavailable. Close and reopen to retry."
              : books
                  .filter(
                    (b) =>
                      !(code && Object.hasOwn(seriesNames, code)) ||
                      b.code === code,
                  )
                  .map((b) => <Lookup key={b.code} book={b} />)}
          <a href="/intelligence/research">Releases and revisions →</a>
        </>
      )}
    </details>
  );
}
