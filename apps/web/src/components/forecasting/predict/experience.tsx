"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { parse } from "@/components/intelligence/life/math";
import { names } from "../studio/rules";
import { Explanation } from "./meaning";
import { Controls } from "./controls";
import { Matrix } from "./matrix";
import { Outlook } from "./outlook";
import { Prices, Reliability } from "./prices";
import {
  find,
  link,
  preview,
  type Model,
  type Stock,
  type Choice,
} from "./records";
export function Experience({
  stocks,
  fixed,
  initial,
}: {
  stocks: Stock[];
  fixed?: "cpi" | "wpi";
  initial?: Choice;
}) {
  const first = fixed ? preview(stocks[0]) : undefined;
  const defaults: Choice = {
    codes: fixed ? [fixed] : [],
    models: first ? [first.model] : [],
    months: first?.months ?? 6,
  };
  const [draft, set] = useState(initial ?? defaults);
  const [result, show] = useState<Choice | undefined>(
    initial ?? (first ? defaults : undefined),
  );
  const [model, pick] = useState<Model>();
  const [input, write] = useState(fixed === "wpi" ? "100000" : "10000");
  const router = useRouter(),
    [busy, wait] = useTransition();
  function edit(value: Choice) {
    // Do not restore an earlier applied result after clearing or editing.
    const url = new URL(location.href);
    if (
      ["codes", "model", "models", "horizon"].some((k) =>
        url.searchParams.has(k),
      )
    ) {
      for (const key of ["codes", "model", "models", "horizon"])
        url.searchParams.delete(key);
      window.history.replaceState(null, "", url);
    }
    set(value);
    show(undefined);
    pick(undefined);
  }
  function apply() {
    show(draft);
    const url = new URL(location.href);
    url.searchParams.set("models", draft.models.join(","));
    url.searchParams.set("model", draft.models[0]);
    url.searchParams.set("horizon", String(draft.months));
    url.searchParams.set("codes", draft.codes.join(","));
    window.history.replaceState(null, "", url);
  }
  const selected =
    fixed && result
      ? result.models
          .map((m) => find(stocks, fixed, m, result.months))
          .filter((o) => o !== undefined)
      : [];
  const current = selected.find((o) => o.model === model) ?? selected[0];
  const failures = stocks.filter((s) => s.failed);
  return (
    <div className="fp">
      {!fixed && <Outlook stocks={stocks} />}
      <section id="predict">
        {fixed ? (
          <>
            <h1>
              {fixed === "cpi"
                ? "How might everyday prices change?"
                : "Could wholesale prices change?"}
            </h1>
            <p>
              {fixed === "cpi"
                ? "CPI tracks changes in the average prices households pay for goods and services across India."
                : "WPI tracks how the prices of goods change at the wholesale level before reaching most consumers."}
            </p>
          </>
        ) : (
          <>
            <h2>Compare the predictions that matter to you</h2>
            <p>
              Choose economic indicators, forecasting models and a time period.
              We’ll show only your selections.
            </p>
          </>
        )}
        {failures.length > 0 && (
          <div role="alert">
            Couldn’t verify{" "}
            {failures.map((s) => s.code.toUpperCase()).join(", ")} predictions.{" "}
            <button
              disabled={busy}
              onClick={() => wait(() => router.refresh())}
            >
              {busy ? "Checking…" : "Retry"}
            </button>
          </div>
        )}
        <Controls
          fixed={!!fixed}
          stocks={stocks}
          value={draft}
          edit={edit}
          apply={apply}
          reset={() => edit(defaults)}
        />
        {!fixed && result && <Matrix stocks={stocks} choice={result} />}
      </section>
      {fixed && result && (
        <section aria-label="What could change?">
          <Matrix stocks={stocks} choice={result} focus={pick} />
          {current && (
            <Prices
              p={current}
              models={result.models}
              selected={selected}
              focus={pick}
              input={input}
              set={write}
            />
          )}
        </section>
      )}
      {current && (
        <>
          <section>
            <h2>How did the model estimate this?</h2>
            {selected.length > 1 && (
              <div className="fpChips">
                {selected.map((o) => (
                  <button
                    key={o.key}
                    aria-pressed={o.model === current.model}
                    onClick={() => pick(o.model)}
                  >
                    {names[o.model]}
                  </button>
                ))}
              </div>
            )}
            <Explanation p={current} />
            <a href={link(current, true)}>
              Learn about this model in Research →
            </a>
          </section>
          <Reliability p={current} stock={stocks[0]} amount={parse(input)} />
        </>
      )}
    </div>
  );
}
