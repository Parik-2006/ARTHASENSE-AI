"use client";
import { useState, useEffect, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { VIEW_NAME } from "@/lib/indicator-view";
import { period, step, meanings } from "@/components/overview/pulse-data";
import { History } from "./history";
import { Money, Engines, Journey, Production } from "./activities";
import {
  explain,
  fmt,
  level,
  since,
  stamp,
  type Story,
  type Stamp,
} from "./economics";
const editorial = {
  gdp: [
    "How India grows",
    "GDP measures the value of final goods and services produced in India. Real GDP adjusts for price changes. Nominal GDP uses prices at the time.",
    "GDP adds taxes on products to gross value added and subtracts product subsidies. Each financial year begins in April. A crore is ten million rupees.",
  ],
  cpi: [
    "The value of your money",
    "CPI tracks prices paid by households. When the cost of the basket rises, the same rupees buy less.",
    "Inflation measures how quickly prices change. A lower positive rate means prices are still higher than a year earlier.",
  ],
  wpi: [
    "Before it reaches you",
    "WPI tracks the prices of goods at the wholesale stage. A wholesale rise need not reach shoppers in full.",
    "We divide the wholesale index by its value twelve months earlier, subtract one and multiply by 100. A percentage point is the difference between two rates.",
  ],
  iip: [
    "India’s production engine",
    "IIP tracks how much industry produces, across factories, mines and electricity. It measures volume, not sales, jobs or profit.",
    "An index tracks changes against a base set to 100. A higher index means more production relative to that base.",
  ],
};
const prefix = "artha.study.";
export function remember(story: Story, storage: Storage) {
  const key = prefix + story.id;
  const raw = storage.getItem(key);
  let previous: Stamp | undefined;
  try {
    const x = raw ? JSON.parse(raw) : null;
    if (
      x &&
      Number.isInteger(x.n) &&
      typeof x.base === "string" &&
      [x.rate, x.level].every((v) => v === null || Number.isFinite(v))
    )
      previous = x;
  } catch {
    /* A malformed local entry can be replaced with the current public reading. */
  }
  const now = stamp(story);
  if (!previous || previous.n <= now.n)
    storage.setItem(key, JSON.stringify(now));
  return since(story, previous);
}
function Follow({ story }: { story: Story }) {
  const [message, show] = useState(""),
    [on, follow] = useState(false),
    [blocked, disable] = useState(false);
  const key = prefix + "follow." + story.id;
  useEffect(() => {
    let live = true;
    queueMicrotask(() => {
      if (!live) return;
      try {
        show(remember(story, localStorage));
        follow(localStorage.getItem(key) === "1");
      } catch {
        disable(true);
      }
    });
    return () => {
      live = false;
    };
  }, [story, key]);
  const failed = "Browser storage unavailable. Preferences are off.";
  return (
    <div className="returning">
      <b>Since your last visit</b>
      <small role="status">{blocked ? failed : message}</small>
      {!blocked && (
        <div className="tools">
          <button
            aria-pressed={on}
            onClick={() => {
              try {
                if (on) localStorage.removeItem(key);
                else localStorage.setItem(key, "1");
                follow(!on);
                window.dispatchEvent(new Event("artha-follow"));
              } catch {
                disable(true);
              }
            }}
          >
            {on ? "Unfollow" : "Follow"} {story.id.toUpperCase()}
          </button>
          <button
            onClick={() => {
              try {
                localStorage.removeItem(prefix + "brief.v1");
                localStorage.removeItem("artha.visit.v1");
                for (const id of Object.keys(VIEW_NAME)) {
                  localStorage.removeItem(prefix + id);
                  localStorage.removeItem(prefix + "follow." + id);
                }
                follow(false);
                window.dispatchEvent(new Event("artha-follow"));
                show("Indicator preferences and visit history cleared.");
              } catch {
                disable(true);
              }
            }}
          >
            Reset preferences
          </button>
        </div>
      )}
      <small>
        {on ? "Following on this browser · " : ""}Only indicator preferences and
        last seen public readings stay here.
      </small>
    </div>
  );
}
export function Experience({
  story,
  release,
  forecast,
  children,
}: {
  story: Story;
  release: ReactNode;
  forecast: ReactNode;
  children: ReactNode;
}) {
  const { id, rows, base } = story,
    last = rows.at(-1)!,
    prev = rows.find((r) => r.n === last.n - step(id));
  const [n, pick] = useState(
    id === "wpi"
      ? (rows.filter((r) => r.peer != null && r.rate != null).at(-1)?.n ??
          last.n)
      : last.n,
  );
  const [sync, refresh] = useState(0);
  const search = useSearchParams();
  const [deep] = useState(() =>
    ["range", "from", "to", "base", "measure", "sector", "tour"].some((k) =>
      search.has(k),
    ),
  );
  const [open, set] = useState(deep);
  const Activity = { cpi: Money, wpi: Journey, gdp: Engines, iip: Production }[
    id
  ];
  const research = (
    <details
      id="research"
      className="research"
      open={open}
      onToggle={(e) => set(e.currentTarget.open)}
    >
      <summary>Research details · history, sources &amp; CSV</summary>
      {open && children}
    </details>
  );
  const other = {
    gdp: ["iip", "How is industrial production changing?"],
    cpi: ["wpi", "How do wholesale prices compare?"],
    wpi: ["cpi", "What happened to ₹1,000?"],
    iip: ["gdp", "How is India growing?"],
  }[id];
  return (
    <>
      {deep && research}
      <div className="journey" data-series={id}>
        <div className="intro">
          <div className="story">
            <div className="eyebrow">
              {VIEW_NAME[id].full} · {id.toUpperCase()}
            </div>
            <h1>
              {editorial[id][0]}
              <span className="sr-only">
                {" "}
                · {VIEW_NAME[id].full} ({id.toUpperCase()})
              </span>
            </h1>
            <p>{editorial[id][1]}</p>
            <div className="reading6">
              <strong>{fmt(last.rate)}</strong>
              <b>
                {meanings[id]}
                <br />
                {period(id, last.n)}
              </b>
            </div>
            <p>{explain(id, last, prev)}</p>
            <small>
              {level(id, last.level)} ·{" "}
              {id === "gdp" ? "Constant prices" : "Index"} · Base {base}
            </small>
            {prev?.rate != null && last.rate != null && (
              <small>
                {period(id, prev.n)} · {fmt(prev.rate)} · Change{" "}
                {fmt(last.rate - prev.rate, " percentage points")}
              </small>
            )}
            <small>
              {last.rate == null
                ? "Annual rate unavailable"
                : id === "wpi"
                  ? "OEA via MoSPI · calculated annual rate"
                  : last.calculated
                    ? "MoSPI · calculated annual rate"
                    : "MoSPI · official annual rate"}
            </small>
            {release}
            <details>
              <summary>How do I read this?</summary>
              {editorial[id][2]} Annual rates compare the same{" "}
              {id === "gdp" ? "quarter" : "month"} one year apart. The latest
              stored estimates can be revised. A percentage point is the
              difference between two rates.{" "}
              {id !== "gdp" &&
                "The index sets the average level in the base period to 100."}
            </details>
            <a className="jump" href="#activity">
              {
                {
                  gdp: "Explore industries",
                  cpi: "Compare purchasing power",
                  iip: "Explore the calendar",
                  wpi: "Follow a product",
                }[id]
              }{" "}
              ↓
            </a>
          </div>
          <History key={sync} story={story} selected={n} onPick={pick} />
        </div>
        <Activity
          story={story}
          n={n}
          pick={(value) => {
            pick(value);
            refresh((v) => v + 1);
          }}
        />
        <section className="halves closer">
          <div>{forecast}</div>
          <Follow story={story} />
        </section>
        {!deep && research}
        <nav aria-label="Explore another question">
          <Link href={"/indicators/" + other[0]}>{other[1]} ↗</Link>
          <Link href={id === "cpi" ? "/scenarios" : "/intelligence"}>
            {id === "cpi"
              ? "Is your salary keeping up?"
              : "What changed across the economy?"}{" "}
            ↗
          </Link>
        </nav>
      </div>
    </>
  );
}
