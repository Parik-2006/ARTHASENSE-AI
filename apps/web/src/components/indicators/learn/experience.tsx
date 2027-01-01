"use client";
import { useState, useEffect, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { VIEW_NAME } from "@/lib/indicator-view";
import { Explorer, type Dataset } from "./explorer";
import "./explorer.css";
import { since, stamp, type Story, type Stamp } from "./economics";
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
  dataset,
  release,
  health,
  children,
}: {
  story: Story;
  dataset: Dataset;
  release: ReactNode;
  health?: ReactNode;
  children: ReactNode;
}) {
  const search = useSearchParams();
  const [open, set] = useState(() =>
    ["range", "from", "to", "base", "measure", "sector", "tour"].some((k) =>
      search.has(k),
    ),
  );
  return (
    <div className="journey intelligenceLab" data-series={story.id}>
      <div className="labNav">
        <Link href={"/forecasting/" + story.id}>Explore forecasts ↗</Link>
        <details>
          <summary>☆ Follow &amp; visits</summary>
          <Follow story={story} />
        </details>
      </div>
      {health}
      <Explorer story={story} dataset={dataset} release={release} />
      <details
        id="research"
        className="research"
        open={open}
        onToggle={(e) => set(e.currentTarget.open)}
      >
        <summary>Research details · history, sources &amp; CSV</summary>
        {open && children}
      </details>
      <Link href={"/intelligence?indicator=" + story.id}>
        Explore India’s Economic Story ↗
      </Link>
    </div>
  );
}
