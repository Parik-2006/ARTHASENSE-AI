"use client";
import { useState, useRef } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { codes } from "@/components/research/math";
import { engine, type Answer } from "@/lib/ask/answer";
import type { Collection } from "@/lib/ask/evidence";
import { Visual } from "./visual";
import dynamic from "next/dynamic";
const Review = dynamic(() => import("./review").then((m) => m.Review));
import { Future } from "./future";
import { assumptions } from "@/lib/ask/future";
import { Citation } from "./citation";
const starters = [
  "Latest CPI inflation",
  "How is India doing?",
  "Show WPI history",
  "Why did IIP growth change?",
  "Salary vs inflation",
  "Can I trust AI forecasts?",
  "CPI vs WPI",
];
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
export function Conversation({ data }: { data: Collection[] }) {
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
  const [draft, setDraft] = useState(typeof seed === "string" ? seed + (code ? " " + code.toUpperCase() : "") : "");
  const [turns, set] = useState<Answer[]>([]);
  const [revision, bump] = useState(0);
  const [personal, configure] = useState<ReturnType<typeof assumptions> | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const current = turns[0],
    point = current?.points.at(-1);
  function ask(query: string) {
    if (!query.trim()) return;
    const answer = engine.answer({ query, data, ctx: current?.plan ?? {} });
    bump((v) => v + 1);
    configure(answer.plan.intent === "private" ? assumptions(query) : null);
    set([answer, ...turns.filter((a) => a.plan.intent !== "private").slice(0, 4)]);
    setDraft("");
  }
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft);
        }}
      >
        <label htmlFor="question">Ask about the economy</label>
        <textarea
          ref={input}
          id="question"
          maxLength={400}
          rows={2}
          autoComplete="off"
          spellCheck={false}
          placeholder="For example, what was inflation in November 2026?"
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
            Ask ArthaSense →
          </button>
          <button
            type="button"
            onClick={() => {
              configure(null);
              set([]);
              setDraft("");
              input.current?.focus();
            }}
          >
            Clear conversation
          </button>
        </div>
        <small>
          Questions stay in this tab. Local rules and stored data · No external AI. Shift + Enter adds a line.
        </small>
      </form>
      {data.length < 4 && (
        <p role="alert">
          Some series are unavailable. <button onClick={() => location.reload()}>Retry public data</button>
        </p>
      )}
      <div role="status" className="sr-only">
        {current?.summary}
      </div>
      {current && (
        <article key={turns.length + current.summary}>
          <div className="kicker">{current.plan.intent === "private" ? "Private scenario" : "Local answer"}</div>
          <h2>{current.summary}</h2>
          <p>{current.note}</p>
          {current.plan.intent === "forecast" && (
            <Review key={revision} data={data} code={current.plan.code} model={current.plan.model} />
          )}
          {personal && <Future key={revision} initial={personal} />}
          {point && (
            <Visual
              detective={current.plan.intent === "investigate"}
              points={current.points}
              expanded={current.plan.intent === "history"}
            />
          )}
          {point && <Citation point={point} open={current.plan.intent === "source"} />}
          <div className="actions">
            {current.plan.intent !== "private" && <Copy text={current.summary} />}
            {point && (
              <>
                <Link href={"/indicators/" + point.code}>Open {point.code.toUpperCase()}</Link>
                <button onClick={() => ask("Previous year")}>Previous year</button>
                <button onClick={() => ask("Show this as a chart")}>Show history</button>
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
      <h2>{current ? "Explore another question" : "Start with a question"}</h2>
      <div className="actions">
        {starters.map((q) => (
          <button key={q} onClick={() => ask(q)}>
            {q}
          </button>
        ))}
      </div>
      {turns.length > 1 && (
        <details>
          <summary>Earlier public answers</summary>
          {turns.slice(1).map((a, i) => (
            <p key={i}>{a.summary}</p>
          ))}
        </details>
      )}
    </>
  );
}
