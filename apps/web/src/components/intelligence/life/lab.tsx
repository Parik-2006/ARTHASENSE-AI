"use client";
import { useState, useEffect } from "react";
import { Salary } from "./salary";
import { Lifestyle } from "./lifestyle";
import { Compare, Economy } from "./compare";
import type { Series } from "./math";
const tabs = ["Salary", "Lifestyle", "Two futures", "Economy"];
export function Lab({ data }: { data: Series[] }) {
  const [j, pick] = useState(0),
    [seed, reset] = useState(0);
  useEffect(() => {
    function sync() {
      const at = tabs.findIndex(
        (t) => "#" + t.toLowerCase().replace(" ", "-") === location.hash,
      );
      pick(at < 0 ? 0 : at);
    }
    const timer = setTimeout(sync, 0);
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);
  return (
    <section className="life" id="lab">
      <div className="spread">
        <div className="kicker">What if? · Editable examples</div>
        <a href="#research">Research scenarios ↓</a>
      </div>
      <div className="chips navs">
        {tabs.map((t, i) => (
          <button
            key={t}
            aria-pressed={j === i}
            onClick={() => {
              pick(i);
              window.history.pushState(
                null,
                "",
                "#" + t.toLowerCase().replace(" ", "-"),
              );
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="spread">
        <small>
          Private to this page. Switching tools clears your edits. Hypothetical
          paths, independent of forecasts.
        </small>
        <button onClick={() => reset(seed + 1)}>Reset example</button>
      </div>
      <div key={seed}>
        {j === 0 ? (
          <Salary />
        ) : j === 1 ? (
          <Lifestyle />
        ) : j === 2 ? (
          <Compare data={data} />
        ) : (
          <Economy data={data} />
        )}
      </div>
      <div className="spread">
        <a href="/intelligence#travel">What happened to ₹1,000 over time? →</a>
        {j === 0 ? (
          <a href="#lifestyle">Explore future expenses →</a>
        ) : (
          <a href="/forecasting">Explore stored forecasts →</a>
        )}
      </div>
    </section>
  );
}
