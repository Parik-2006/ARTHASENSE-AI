import { useState } from "react";
import { names } from "../studio/rules";
import { Art } from "./art";
import { help } from "./meaning";
import {
  duration,
  durations,
  indicators,
  labels,
  primary,
  toggle,
  type Choice,
  type Stock,
  type Model,
} from "./records";

export function Controls({
  value,
  edit,
  apply,
  reset,
  stocks,
  fixed,
}: {
  value: Choice;
  edit: (v: Choice) => void;
  apply: () => void;
  reset: () => void;
  stocks: Stock[];
  fixed: boolean;
}) {
  const { codes, models, months } = value;
  const [hint, explain] = useState<Model>();
  const available = (n: number) =>
    stocks.some(
      (s) =>
        codes.includes(s.code) &&
        s.estimates.some(
          (p) => p.months === n && (!models.length || models.includes(p.model)),
        ),
    );
  const empty = !codes.length || !models.length;
  const active = hint ?? models.at(-1);
  function model(m: Model) {
    const on = models.includes(m);
    return (
      <button
        key={m}
        aria-pressed={on}
        onFocus={() => explain(m)}
        onClick={() => {
          explain(m);
          edit({ ...value, models: toggle(models, m) });
        }}
      >
        {on && <span aria-hidden="true">✓ </span>}
        {names[m]}
      </button>
    );
  }
  return (
    <div className="fpControls">
      {!fixed && (
        <fieldset>
          <legend>1 · What do you want to predict?</legend>
          <div className="fpChips">
            {indicators.map((k) => (
              <button
                key={k}
                aria-pressed={codes.includes(k)}
                onClick={() => edit({ ...value, codes: toggle(codes, k) })}
              >
                <Art code={k} />
                {codes.includes(k) && <span aria-hidden="true">✓ </span>}
                {k.toUpperCase()} · {labels[k]}
              </button>
            ))}
            <button onClick={() => edit({ ...value, codes: indicators })}>
              Select all
            </button>
            <button onClick={() => edit({ ...value, codes: [] })}>Clear</button>
          </div>
        </fieldset>
      )}
      <fieldset>
        <legend>{!fixed && "2 · "}Choose forecasting models</legend>
        <div className="fpChips">
          {primary.map(model)}
          <button onClick={() => edit({ ...value, models: primary })}>
            Select all
          </button>
          <button
            onClick={() => {
              explain(undefined);
              edit({ ...value, models: [] });
            }}
          >
            Clear
          </button>
        </div>
        <div className="fpLine">
          <small aria-live="polite">
            {active
              ? names[active] + " · " + help[active][0]
              : "Focus a method to learn how it works."}
          </small>
          <details>
            <summary>
              Advanced reference
              {models.includes("naive") ? " · Naive selected" : ""}
            </summary>
            {model("naive")} Assuming no change
          </details>
        </div>
      </fieldset>
      <fieldset>
        <legend>{!fixed && "3 · "}How far ahead?</legend>
        <div className="fpChips">
          {durations.map((n) => (
            <button
              key={n}
              aria-pressed={months === n}
              disabled={!available(n)}
              onClick={() => edit({ ...value, months: n })}
            >
              {duration(n)}
            </button>
          ))}
        </div>
        <small>
          Only periods with a saved, pending estimate can be applied.{" "}
          {codes.includes("gdp") &&
            "GDP is quarterly. One month is unsupported. Three, six and twelve months mean one, two and four quarters."}
        </small>
      </fieldset>
      <div className="fpLine">
        <b role="status">
          {empty
            ? "Choose at least one indicator and one model to continue."
            : !available(months)
              ? "No pending prediction for this period. Choose an enabled period or change your selection."
              : codes.length +
                " indicator" +
                (codes.length === 1 ? "" : "s") +
                " · " +
                models.length +
                " model" +
                (models.length === 1 ? "" : "s") +
                " · " +
                duration(months)}
        </b>
        <div>
          <button
            className="fpPrimary"
            disabled={empty || !available(months)}
            onClick={apply}
          >
            {fixed ? "Show prediction" : "Show predictions"} →
          </button>
          <button
            onClick={() => {
              explain(undefined);
              reset();
            }}
          >
            Reset selections
          </button>
        </div>
      </div>
    </div>
  );
}
