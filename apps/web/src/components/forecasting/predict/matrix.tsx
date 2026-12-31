import { useState, useRef } from "react";
import type { Code } from "@/components/research/math";
import { names } from "../studio/rules";
import { Base, Explanation, Band, impact } from "./meaning";
import {
  duration,
  labels,
  level,
  percent,
  period,
  link,
  matching,
  find,
  type Stock,
  type Estimate,
  type Choice,
  type Model,
} from "./records";

function Agreement({ values }: { values: Estimate[] }) {
  const group = matching(values);
  if (!group.length) return null;
  const up = group.filter((o) => o.change > 0).length,
    down = group.filter((o) => o.change < 0).length;
  return (
    <div>
      <b>{group[0].code.toUpperCase()}</b> ·{" "}
      {group.length > 1 ? (
        <>
          Of {group.length} comparable models, {up} expect a rise, {down} a fall
          and {group.length - up - down} no change.
        </>
      ) : (
        "No matched pair."
      )}{" "}
      {values.length > group.length &&
        "Different starting data excluded: " +
          values
            .filter((o) => !group.includes(o))
            .map((o) => names[o.model])
            .join(", ")}
    </div>
  );
}
export function Matrix({
  choice,
  stocks,
  focus,
}: {
  choice: Choice;
  stocks: Stock[];
  focus?: (m: Model) => void;
}) {
  const { models, codes, months } = choice;
  const [change, set] = useState(false),
    [detail, open] = useState<Estimate>();
  const dialog = useRef<HTMLDialogElement>(null);
  const one = codes.length === 1,
    single = models.length === 1;
  const get = (k: Code, m: Model) => find(stocks, k, m, months);
  const groups = codes.map((k) =>
    models.map((m) => get(k, m)).filter((p) => p !== undefined),
  );
  function cell(k: Code, m: Model) {
    const p = get(k, m);
    if (!p)
      return (
        <span data-cell={k + "-" + m} className="fpMissing">
          {stocks.find((s) => s.code === k)?.failed
            ? "Service unavailable"
            : k === "gdp" && months === 1
              ? "GDP is quarterly"
              : k === "iip" &&
                  months === 1 &&
                  stocks
                    .find((s) => s.code === k)
                    ?.estimates.some((o) => o.latest > o.origin)
                ? "No pending one-month estimate"
                : "No saved prediction"}
        </span>
      );
    return (
      <button
        data-cell={k + "-" + m}
        data-run={p.id}
        className="fpCell"
        aria-label={
          names[m] +
          " " +
          k.toUpperCase() +
          " " +
          level(k, p.value) +
          " " +
          percent(p.change) +
          " " +
          period(k, p.target) +
          " · Explain"
        }
        onClick={() => {
          open(p);
          dialog.current?.showModal();
        }}
      >
        <strong>{change ? percent(p.change) : level(k, p.value)}</strong>
        {!change && <small>{percent(p.change)}</small>}
        {matching(groups[codes.indexOf(k)]).length !==
          groups[codes.indexOf(k)].length && (
          <small>
            {period(k, p.origin)} → {period(k, p.target)} · from{" "}
            {level(k, p.start)}
          </small>
        )}
      </button>
    );
  }
  const short = one && single,
    transpose = single && !one;
  const rowKeys = transpose ? codes : models;
  return (
    <div className="fpResults">
      <div className="fpLine">
        <h3>
          {short
            ? labels[codes[0]] + " · " + names[models[0]]
            : "Prediction comparison"}{" "}
          · {duration(months)}
        </h3>
        <div>
          {["Predicted values", "Percentage change"].map((t, i) => (
            <button
              key={t}
              aria-pressed={change === !!i}
              onClick={() => set(!!i)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      {groups.map(
        (g, i) =>
          g.length > 0 &&
          matching(g).length === g.length && (
            <div key={codes[i]} className="fpReference">
              <b>
                {codes[i].toUpperCase()} → {period(codes[i], g[0].target)}
              </b>
              {codes[i] === "gdp" &&
                " · " + months / 3 + " quarter" + (months === 3 ? "" : "s")}
              <Base p={g[0]} />
            </div>
          ),
      )}
      {short ? (
        <div className="fpSingle">
          {cell(codes[0], models[0])}
          <p>{!focus && groups[0][0] && impact(groups[0][0])}</p>
        </div>
      ) : (
        <table
          className={
            "fpTable" + (!transpose && codes.length > 2 ? " grouped" : "")
          }
        >
          <caption className="sr-only">
            {transpose ? names[models[0]] : "Selected models"} ·{" "}
            {duration(months)}
          </caption>
          <thead>
            <tr>
              {transpose ? (
                <>
                  <th scope="col">Indicator · {names[models[0]]}</th>
                  <th scope="col">Starting value</th>
                  <th scope="col">
                    {change ? "Change" : "Prediction & change"}
                  </th>
                </>
              ) : (
                <>
                  <th scope="col">Model</th>
                  {codes.map((k) => (
                    <th key={k} scope="col">
                      {k.toUpperCase()}
                      {one && (change ? " change" : " prediction")}
                    </th>
                  ))}
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {rowKeys.map((r, i) => (
              <tr key={r}>
                <th scope="row">
                  {transpose ? codes[i].toUpperCase() : names[models[i]]}
                </th>
                {transpose ? (
                  <>
                    <td>
                      {groups[i][0] ? level(codes[i], groups[i][0].start) : "—"}
                    </td>
                    <td>{cell(codes[i], models[0])}</td>
                  </>
                ) : (
                  codes.map((k) => (
                    <td key={k} data-label={k.toUpperCase()}>
                      {cell(k, models[i])}
                    </td>
                  ))
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <small>
        Choose a value to see how it was estimated. Changes cover the whole
        period.
        {!one &&
          " Different indices measure different things. A higher level does not mean a better result."}
      </small>
      {!single && groups.some((g) => g.length >= 2) && (
        <details>
          <summary>Do these models agree?</summary>
          {groups.map(
            (g, i) => g.length >= 2 && <Agreement values={g} key={codes[i]} />,
          )}
          <small>Agreement does not establish accuracy.</small>
        </details>
      )}
      <dialog
        ref={dialog}
        aria-label="Prediction explanation"
        onClose={() => open(undefined)}
      >
        {detail && (
          <>
            <div className="fpLine">
              <h3>
                {names[detail.model]} · {labels[detail.code]}
              </h3>
              <button onClick={() => dialog.current?.close()}>Close ×</button>
            </div>
            <h2>
              {level(detail.code, detail.value)} · {percent(detail.change)}
            </h2>
            <p>
              {duration(months)} to {period(detail.code, detail.target)}
            </p>
            <Base p={detail} />
            <Band p={detail} />
            <Explanation p={detail} />
            <p>{impact(detail)}</p>
            {focus ? (
              <button
                onClick={() => {
                  focus(detail.model);
                  dialog.current?.close();
                }}
              >
                Use for illustration
              </button>
            ) : null}
            <a href={link(detail, !!focus)}>Explore full prediction →</a>
          </>
        )}
      </dialog>
    </div>
  );
}
