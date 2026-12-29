import { useState } from "react";
import Link from "next/link";
import { flag, watches, watchKey } from "../layout/preferences";
import { indiaDay } from "../layout/daily";
import { RecordView, type Ref } from "../forecasting/studio/follow";
import { latest, age } from "@/lib/ask/brief";
import type { Collection } from "@/lib/ask/evidence";
function snapshot(data: Collection[]) {
  const now = Date.now();
  try {
    return {
      now,
      follow: data.filter((c) => localStorage.getItem(flag + c.code) === "1"),
      items: watches(localStorage.getItem(watchKey)),
      blocked: false,
    };
  } catch {
    return { now, follow: [], items: [], blocked: true };
  }
}
function Status({ item }: { item: Ref }) {
  const [open, set] = useState(false);
  return (
    <details onToggle={(e) => set(e.currentTarget.open)}>
      <summary>
        {item.code.toUpperCase()} · target {item.target} · run #{item.id}
      </summary>
      {open && <RecordView item={item} />}
    </details>
  );
}
export function Briefing({ data, ask }: { data: Collection[]; ask: (q: string) => void }) {
  const [view, set] = useState<ReturnType<typeof snapshot>>();
  const list = view?.follow.length ? view.follow : data;
  const pick = view && list.length ? list[indiaDay(view.now) % list.length] : null;
  function open(q: string) {
    ask(q);
    document.getElementById("question")?.focus();
  }
  return (
    <details id="briefing" onToggle={(e) => set(e.currentTarget.open ? snapshot(data) : undefined)}>
      <summary>Your Economic Briefing</summary>
      {view && (
        <>
          <h2>India’s economy in a minute</h2>
          <p>
            {view.blocked ? "Preferences unavailable. " : view.follow.length ? "Your follows appear first. " : ""}Latest
            stored annual changes. Next release dates unverified.
          </p>
          {[...view.follow, ...data.filter((c) => !view.follow.includes(c))].map((c) => {
            const p = latest(c),
              name = c.code.toUpperCase();
            return (
              <details key={name}>
                <summary>
                  {name} ·{" "}
                  {p
                    ? p.period.slice(0, 7) +
                      (c.code === "gdp" ? " quarter start" : "") +
                      " · " +
                      p.value.toFixed(2) +
                      "%"
                    : "Annual reading unavailable"}
                </summary>
                {p && (
                  <>
                    <p>
                      {p.source.publisher} · base {p.source.baseYear} · {age(p.period, view.now)}. Retrieved{" "}
                      {p.proof.retrievedAt}. Published {p.proof.publishedAt ?? "date unknown"}.{" "}
                      {p.derived ? "Calculated from matching levels." : "Source rate."}
                    </p>
                    <div className="actions">
                      <button onClick={() => open("Explain " + name)}>Explain {name}</button>
                      <button onClick={() => open("Show " + name + " history")}>Show data</button>
                      <button onClick={() => open("Compare " + name + " with last year")}>
                        Compare with last year
                      </button>
                    </div>
                  </>
                )}
              </details>
            );
          })}
          {pick && (
            <button onClick={() => open("Show " + pick.code.toUpperCase() + " history")}>
              Today’s discovery · explore {pick.code.toUpperCase()} history
            </button>
          )}
          {view.items.length > 0 && <h3>Check followed forecasts</h3>}
          {view.items.map((item) => (
            <Status key={[item.code, item.target, item.id].join("/")} item={item} />
          ))}
          <p>
            <Link href="/">Manage follows and check changes since your last visit</Link>
          </p>
        </>
      )}
    </details>
  );
}
