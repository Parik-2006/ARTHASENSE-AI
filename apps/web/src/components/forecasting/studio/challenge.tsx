"use client";
import Link from "next/link";
import { useState, useRef } from "react";
import { monthLabel } from "@/lib/forecasting";
import { fmt, type Code } from "@/components/research/math";
import {
  name,
  isML,
  models,
  directions,
  tolerance,
  validGuess,
  type Round,
  type Mode,
} from "./rules";
import { reveal, startRound } from "./actions";
import { Trace } from "./spark";

type Answer = NonNullable<Awaited<ReturnType<typeof reveal>>>;
type Entry = { round: Round; mode: Mode; answer: Answer };
export function Challenge() {
  const [code, setCode] = useState<Code>("cpi"),
    [model, setModel] = useState("xgboost"),
    [h, setH] = useState(1);
  const [round, set] = useState<Round | null>(null),
    [mode, switchMode] = useState<Mode>("direction"),
    [guess, edit] = useState(""),
    [log, save] = useState<Entry[]>([]),
    [busy, work] = useState(false),
    [error, warn] = useState("");
  const lock = useRef(false);
  const result = log.find((x) => x.round.token === round?.token)?.answer;
  const last = round?.history.at(-1)?.value ?? 0;
  const same = log.filter((x) => x.mode === mode && x.round.code === code);
  const pool = log.filter(
    (x) => x.round.model === model && x.round.code === code && x.round.h === h,
  );
  const change = () => {
    set(null);
    warn("");
    edit("");
  };
  async function submit(next: boolean) {
    if (
      lock.current ||
      (!next && (!round || result || !validGuess(mode, guess)))
    )
      return;
    lock.current = true;
    work(true);
    warn("");
    try {
      const spec = { code, model, h };
      if (next) {
        const r = await startRound(
          spec,
          log.map((x) => x.round.token),
        );
        if (!r) throw Error();
        set(r);
        edit(
          mode === "value"
            ? String(Number(r.history.at(-1)!.value.toFixed(4)))
            : "",
        );
      } else if (round) {
        const answer = await reveal(spec, round.token, mode, guess);
        if (!answer || answer.key !== round.token) throw Error();
        save((old) =>
          old.some((x) => x.round.token === answer.key)
            ? old
            : [...old, { round, mode, answer }],
        );
      }
    } catch {
      warn(
        "No verified round available. Retry or choose another model or horizon.",
      );
    } finally {
      work(false);
      lock.current = false;
    }
  }
  const finished = round && pool.length >= round.size;
  return (
    <div className="studio challenge">
      <div className="eyeline">
        Historical replay · latest available research data
      </div>
      <h1>{isML(model) ? "Can You Beat the AI?" : "Challenge a model"}</h1>
      <p>
        Choose a direction or guess an index level. Submit to reveal the model
        and the outcome. This replay uses revised observations. It isn’t a live
        contest.
      </p>
      <fieldset disabled={busy} className="fline selectors">
        <label>
          Indicator
          <select
            value={code}
            onChange={(e) => {
              setCode(e.target.value as Code);
              change();
            }}
          >
            {["cpi", "wpi", "iip"].map((k) => (
              <option value={k} key={k}>
                {k.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
        <label>
          Opponent
          <select
            value={model}
            onChange={(e) => {
              setModel(e.target.value);
              change();
            }}
          >
            {models.map((m) => (
              <option value={m} key={m}>
                {name(m)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Months ahead
          <select
            value={h}
            onChange={(e) => {
              setH(+e.target.value);
              change();
            }}
          >
            {[1, 3, 6, 12].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        {(["direction", "value"] as const).map((m) => (
          <button
            key={m}
            aria-pressed={m === mode}
            onClick={() => {
              if (m !== mode) {
                switchMode(m);
                change();
              }
            }}
          >
            {m === "direction" ? "Direction" : "Exact value"}
          </button>
        ))}
      </fieldset>
      {!round ? (
        <section className="invitation">
          <div className="eyeline">
            {code.toUpperCase()} · {name(model)} ·{" "}
            {isML(model)
              ? "Machine learning"
              : "Statistical benchmark or model"}
          </div>
          <h2>Where did the index go?</h2>
          <p>
            1. Inspect the readings up to the cutoff.
            <br />
            2. Pick {mode === "direction" ? "a direction" : "an index level"}.
            <br />
            3. Reveal both estimates and the recorded outcome.
          </p>
          <button
            disabled={busy}
            className="primary"
            onClick={() => submit(true)}
          >
            Start challenge
          </button>{" "}
          <Link href={"/forecasting/" + code}>Just explore forecasts →</Link>
          <small>
            GDP has too few comparable observations for scored rounds.
          </small>
        </section>
      ) : (
        <section className="pair" key={round.token}>
          <div>
            <h2>
              {code.toUpperCase()} · {monthLabel(round.target)}
            </h2>
            <p>
              Last known index · {fmt(last)} in {monthLabel(round.origin)}
            </p>
            <Trace
              data={round.history}
              target={round.target}
              origin={round.origin}
              marks={
                result
                  ? [
                      { label: name(model), value: result.prediction },
                      { label: "Actual", value: result.actual },
                      ...(mode === "value"
                        ? [{ label: "You", value: +result.guess }]
                        : []),
                    ]
                  : []
              }
            />
            <small>
              {code === "wpi" ? "OEA via " : ""}MoSPI · Base {round.base} ·{" "}
              {code === "cpi"
                ? "Includes official back history where needed."
                : "Older history linked with the official factor where needed."}{" "}
              Target is an index level, not a rate.
            </small>
          </div>
          {!result ? (
            <form
              className="paper"
              onSubmit={(e) => {
                e.preventDefault();
                submit(false);
              }}
            >
              <h3>
                {mode === "direction"
                  ? "Which way did it move?"
                  : "What was the index level?"}
              </h3>
              {mode === "direction" ? (
                <div className="fline">
                  {directions.map((d) => (
                    <button
                      key={d}
                      type="button"
                      disabled={busy}
                      aria-pressed={guess === d}
                      onClick={() => edit(d)}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              ) : (
                <>
                  <label>
                    Your estimate · index points
                    <input
                      inputMode="decimal"
                      value={guess}
                      disabled={busy}
                      onChange={(e) => edit(e.target.value)}
                    />
                  </label>
                  <input
                    type="range"
                    aria-label="Adjust estimate"
                    disabled={busy}
                    min={Math.floor(last * 0.8)}
                    max={Math.ceil(last * 1.2)}
                    step=".01"
                    value={Number(guess) || last}
                    onChange={(e) => edit(e.target.value)}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => edit(String(Number(last.toFixed(4))))}
                  >
                    Reset estimate
                  </button>
                  {!validGuess(mode, guess) && (
                    <small role="alert">
                      Enter a positive number with at most six decimal places.
                    </small>
                  )}
                </>
              )}
              <p>
                {mode === "direction"
                  ? "Within ±" +
                    tolerance(code) +
                    " points counts as about the same. Both sides score on direction only."
                  : "Smaller absolute error wins. Error differences up to " +
                    tolerance(code) +
                    " index points tie."}
              </p>
              <button
                className="primary"
                disabled={busy || !validGuess(mode, guess)}
              >
                Submit prediction
              </button>
            </form>
          ) : (
            <div className="paper reveal" role="status">
              <div className="eyeline">
                Recorded outcome · {monthLabel(round.target)}
              </div>
              <h3>
                {result.winner === "Tie"
                  ? "This round is a tie."
                  : result.winner === "You"
                    ? "Your estimate was closer."
                    : "The model was closer."}
              </h3>
              <p>
                You · {result.guess}
                <br />
                {name(model)} · {fmt(result.prediction)}{" "}
                {mode === "direction" && " · " + result.model}
                <br />
                <b>Actual · {fmt(result.actual)} index points</b>{" "}
                {mode === "direction" && " · " + result.observed}
              </p>
              <p>
                {mode === "direction"
                  ? "You were " +
                    (result.userError ? "incorrect" : "correct") +
                    " and the model was " +
                    (result.modelError ? "incorrect" : "correct") +
                    "."
                  : "Absolute errors · you " +
                    fmt(result.userError) +
                    " · model " +
                    fmt(result.modelError) +
                    " · difference " +
                    fmt(result.gap) +
                    " index points."}
              </p>
              <small>
                {mode === "direction"
                  ? "Direction compares each level with the last reading."
                  : "Absolute error is the distance from the observed level."}{" "}
                One round cannot establish future accuracy.
              </small>
              <small>Source release · {result.release}</small>
              <Link
                href={
                  "/report-card?indicator=" +
                  code +
                  "&model=" +
                  model +
                  "&horizon=" +
                  h +
                  "&run=" +
                  result.run
                }
              >
                Inspect historical evidence ↗
              </Link>
              {" · "}
              <Link
                href={"/forecasting/" + code + "?model=" + model + "#models"}
              >
                Understand this model
              </Link>
              <div>
                {finished ? (
                  <p>Pool complete. Change settings or reset the session.</p>
                ) : (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => submit(true)}
                  >
                    Try another
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      )}
      {busy && <p role="status">Reading stored evidence…</p>}
      {error && <p role="alert">{error}</p>}
      <div className="session">
        <b>
          {code.toUpperCase()} · {mode} · {same.length}{" "}
          {same.length === 1 ? "round" : "rounds"}
        </b>
        <p>
          You {same.filter((e) => e.answer.winner === "You").length} · Model{" "}
          {same.filter((e) => e.answer.winner === "Model").length} · Ties{" "}
          {same.filter((e) => e.answer.winner === "Tie").length}
          {mode === "direction" &&
            " · Your correct directions " +
              same.filter((e) => !e.answer.userError).length}
        </p>
        <button
          disabled={busy}
          onClick={() => {
            save([]);
            change();
          }}
        >
          Reset session
        </button>
        {(!round || result) && same.length > 0 && (
          <details>
            <summary>Review results</summary>
            {same.map((e) => (
              <p key={e.round.token}>
                {monthLabel(e.round.target)} · {name(e.round.model)} ·{" "}
                {e.round.h}m · You {e.answer.guess} · Forecast{" "}
                {fmt(e.answer.prediction)} · Actual {fmt(e.answer.actual)} ·{" "}
                {e.answer.winner}
              </p>
            ))}
          </details>
        )}
      </div>
    </div>
  );
}
