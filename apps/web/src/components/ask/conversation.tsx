"use client";
import { useState, useRef, useLayoutEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { codes } from "@/components/research/math";
import { converse, remember, type Turn } from "@/lib/ask/conversation";
import type { Plan } from "@/lib/ask/query";
import type { Collection } from "@/lib/ask/evidence";
import { Visual } from "./visual";
import dynamic from "next/dynamic";
const Briefing = dynamic(() => import("./briefing").then((m) => m.Briefing));
const Review = dynamic(() => import("./review").then((m) => m.Review));
import { Future } from "./future";
import { assumptions } from "@/lib/ask/future";
import { detect, explain, labels, type Language } from "@/lib/ask/language";
import { Chain } from "./chain";
import { Pair } from "./pair";
import { Definition } from "./learn";
import { Extra } from "./extra";
import { Citation } from "./citation";
import { Listen } from "./listen";
import { prompts, wordsByLanguage } from "@/lib/ask/locale";
import { Starts } from "./starts";
function Copy({ text }: { text: string }) {
  const [label, set] = useState("Copy answer");
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          set("Copied");
        } catch {
          set("Select text to copy");
        }
      }}
    >
      {label}
    </button>
  );
}
export function Conversation({ data, initial }: { data: Collection[]; initial?: string }) {
  const params = useSearchParams(),
    code = codes.find((c) => c === params.get("series"));
  const seed = (
    {
      forecast: "Explain forecasts",
      salary: "Salary vs inflation",
      guide: "Explain methodology",
      source: "Source of CPI",
      reading: "Latest growth",
    } as Record<string, string>
  )[params.get("topic") ?? ""];
  const [draft, setDraft] = useState(
    initial ?? (typeof seed === "string" ? seed + (code ? " " + code.toUpperCase() : "") : ""),
  );
  const [turns, set] = useState<Turn[]>([]);
  const [language, languageSet] = useState<Language>("en");
  const [manual, lock] = useState(false);
  const words = labels[language],
    local = wordsByLanguage[language];
  const [revision, bump] = useState(0);
  const [personal, configure] = useState<ReturnType<typeof assumptions> | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    // Next can retain the route in an inactive tree. Drop sensitive fields on deactivation and page hide.
    function forget() {
      configure(null);
      setDraft(initial ?? "");
    }
    window.addEventListener("pagehide", forget);
    return () => {
      window.removeEventListener("pagehide", forget);
      forget();
    };
  }, [initial]);
  const [selection, select] = useState<Plan>();
  const [style, setStyle] = useState("Simple");
  const [numbers, only] = useState(false);
  function clear() {
    set([]);
    select(undefined);
    configure(null);
    setDraft("");
    setStyle("Simple");
    only(false);
    lock(false);
    languageSet("en");
    input.current?.focus();
  }
  function back() {
    set(turns.slice(1));
    configure(null);
    select(undefined);
    setDraft("");
    bump((v) => v + 1);
  }
  const current = turns[0],
    point = current?.points.at(-1);
  function ask(query: string) {
    if (!query.trim()) return;
    const command = query.trim().toLowerCase();
    if (/^(start again|clear conversation|new conversation|reset)[.!]?$/.test(command)) {
      clear();
      return;
    }
    if (/^(go back|forget that|back)[.!]?$/.test(command)) {
      back();
      return;
    }
    if (
      current &&
      /^(show only the numbers|use a simpler explanation|explain that more simply|give me an example|show the explanation)[.!]?$/.test(
        command,
      )
    ) {
      only(command.includes("numbers"));
      setStyle(command.includes("example") ? "Student" : "Simple");
      setDraft("");
      return;
    }
    const switchTo = /kannada|ಕನ್ನಡ/i.test(query)
      ? "kn"
      : /hindi|हिंदी|हिन्दी/i.test(query)
        ? "hi"
        : /english/i.test(query)
          ? "en"
          : null;
    if (switchTo) {
      languageSet(switchTo);
      lock(true);
    }
    if (switchTo && current && !/gdp|cpi|iip|wpi|inflation|salary|₹/i.test(query)) {
      languageSet(switchTo);
      lock(true);
      setDraft("");
      return;
    }
    const lang = detect(query);
    if (!manual && lang !== "en") languageSet(lang);
    const answer = converse(query, data, turns, selection);
    select(undefined);
    only(false);
    bump((v) => v + 1);
    configure(answer.plan.intent === "private" ? assumptions(query) : null);
    set(remember(turns, answer));
    setDraft("");
  }
  return (
    <>
      <form
        id="composer"
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft);
        }}
      >
        <div className="actions">
          <label htmlFor="question" lang={language}>
            {words[0]}
          </label>
          <select
            className="language"
            aria-label="Answer language"
            value={language}
            onChange={(e) => {
              languageSet(e.target.value as Language);
              lock(true);
            }}
          >
            <option value="en">English</option>
            <option value="kn">ಕನ್ನಡ</option>
            <option value="hi">हिन्दी</option>
          </select>
        </div>
        <textarea
          ref={input}
          id="question"
          maxLength={400}
          rows={2}
          autoComplete="off"
          spellCheck={false}
          placeholder={local[0]}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              ask(draft);
            }
          }}
        />
        <div className="actions">
          <button className="primary" disabled={!draft.trim()}>
            <span lang={language}>{words[1]}</span>
          </button>
          <button type="button" onClick={clear}>
            <span lang={language}>{words[2]}</span>
          </button>
        </div>
        {current && <a href="#answer">Latest answer ↓</a>}
        <small>
          Questions stay in this tab. Local rules and stored data · No external AI. Shift + Enter adds a line.
        </small>
      </form>
      {data.length < 4 && (
        <p role="alert">
          {local[5]} <button onClick={() => location.reload()}>Retry public data</button>
        </p>
      )}
      <div role="status" className="sr-only">
        {current?.summary}
      </div>
      {current && (
        <article key={revision} id="answer">
          <div className="request">You · {current.label ?? current.plan.intent}</div>
          <div lang={language} className="kicker">
            {current.plan.intent === "private" ? "Private scenario" : words[3]}
          </div>
          <h2>{current.summary}</h2>
          {!numbers && <p lang={language}>{explain(current, language)}</p>}
          {current.parts?.map((a, i) => (
            <section key={i}>
              <h3>{a.summary}</h3>
              {a.points.at(-1) && <Citation point={a.points.at(-1)!} />}
              {a.plan.intent === "forecast" && <Review data={data} code={a.plan.code} model={a.plan.model} />}
            </section>
          ))}
          <div className="actions">
            {turns.length > 1 && <button onClick={back}>Go back</button>}
            {current.plan.intent === "private" && <button onClick={back}>Clear private calculation</button>}
            {current.plan.intent === "compare" && <button onClick={back}>Remove comparison</button>}
            {style !== "Simple" && <button onClick={() => setStyle("Simple")}>Reset style</button>}
            {numbers && <button onClick={() => only(false)}>Show explanation</button>}
          </div>
          {current.plan.intent === "forecast" && (
            <Review key={revision} data={data} code={current.plan.code} model={current.plan.model} />
          )}
          {current.plan.intent === "definition" && current.plan.code && <Definition code={current.plan.code} />}
          {current.plan.intent === "compare" && (
            <Pair left={current.plan.code} right={current.plan.other} years={current.plan.years} data={data} />
          )}
          {personal && <Future key={revision} initial={personal} />}
          {point && (
            <Visual
              style={style}
              setStyle={setStyle}
              onSelect={(p) => select({ code: p.code, period: p.period, metric: p.metric, intent: "reading" })}
              detective={current.plan.intent === "investigate"}
              points={current.points}
              expanded={current.plan.intent === "history"}
            />
          )}
          {current.plan.intent !== "private" && (
            <Listen
              lang={language}
              text={language === "en" ? current.summary : (explain(current, language) ?? local[4])}
            />
          )}
          {(point || current.plan.intent === "compare") && <Chain />}
          {point && (
            <details>
              <summary>How do you know?</summary>
              <p>
                Check the base, reference period and release below. Later revisions can change a reading. A difference
                between two rates is measured in percentage points.
              </p>
              <Citation point={point} open />
              {current.points.length > 1 && <Citation point={current.points[0]} />}
            </details>
          )}
          {point && <Extra point={point} />}
          {point && <Citation label={local[3]} point={point} open={current.plan.intent === "source"} />}
          <div className="actions">
            {current.plan.intent !== "private" && <Copy text={current.summary} />}
            {point && (
              <>
                <Link href={"/indicators/" + point.code}>Open {point.code.toUpperCase()}</Link>
                <button onClick={() => ask("Previous year")} lang={language}>
                  {local[1]}
                </button>
                <button onClick={() => ask("Show this as a chart")} lang={language}>
                  {local[2]}
                </button>
              </>
            )}
            <Link
              href={
                current.plan.intent === "forecast"
                  ? "/report-card"
                  : current.plan.intent === "private"
                    ? "/scenarios"
                    : "/methodology"
              }
            >
              Explore further →
            </Link>
          </div>
        </article>
      )}
      {current ? (
        <details>
          <summary>Explore another question</summary>
          <Starts ask={ask} questions={prompts[language]} />
        </details>
      ) : (
        <Starts ask={ask} questions={prompts[language]} />
      )}
      {initial === undefined && <Briefing data={data} ask={ask} />}
      {turns.length > 1 && (
        <details>
          <summary>Earlier public answers</summary>
          {turns.slice(1).map((a, i) => (
            <button
              key={i}
              onClick={() => {
                configure(null);
                select(undefined);
                set(turns.slice(i + 1));
                bump((v) => v + 1);
              }}
            >
              {a.summary}
            </button>
          ))}
        </details>
      )}
    </>
  );
}
