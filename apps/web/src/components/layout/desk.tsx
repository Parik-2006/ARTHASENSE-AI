"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { codes } from "../research/math";
import { labels, type Series } from "../intelligence/life/math";
import { RecordView, type Ref } from "../forecasting/studio/follow";
import {
  compareVisit,
  destination,
  resumeKey,
  visitKey,
  watchKey,
  watches,
  flag,
  preferenceKeys,
} from "./preferences";
export function Desk({ data }: { data: Series[] }) {
  const [note, set] = useState(""),
    [resume, go] = useState(""),
    [saved, save] = useState<string[]>([]),
    [items, follow] = useState<Ref[]>([]),
    [expanded, expand] = useState(false),
    [selected, select] = useState<Ref>(),
    [lines, show] = useState<string[]>([]);
  function sync() {
    go(destination(localStorage.getItem(resumeKey) ?? ""));
    save(codes.filter((k) => localStorage.getItem(flag + k) === "1"));
    follow(watches(localStorage.getItem(watchKey)));
    select(undefined);
  }
  function unavailable() {
    set("Saving unavailable. You can still explore all pages.");
  }
  useEffect(() => {
    function refresh(event: StorageEvent) {
      if (event.key && !preferenceKeys.includes(event.key)) return;
      if (!event.key || (event.key === visitKey && !event.newValue)) {
        show([]);
        set("Reading history cleared.");
      }
      try {
        sync();
      } catch {
        unavailable();
      }
    }
    const t = setTimeout(() => {
      try {
        sync();
        const { returning, lines, next } = compareVisit(
          data,
          localStorage.getItem(visitKey),
        );
        show(lines);
        set(
          !data.every((x) => x.history.length)
            ? "Some readings unavailable. Check releases."
            : returning
              ? lines.length
                ? "Since your last visit"
                : "No changes in the readings we compared."
              : "Follow an indicator to find it here next time.",
        );
        localStorage.setItem(visitKey, JSON.stringify(next));
      } catch {
        unavailable();
      }
    }, 0);
    window.addEventListener("storage", refresh);
    return () => {
      clearTimeout(t);
      window.removeEventListener("storage", refresh);
    };
  }, [data]);
  function change(key?: string, value?: string) {
    try {
      if (!key) {
        preferenceKeys.forEach((k) => localStorage.removeItem(k));
        show([]);
        set("Local follows, reading history and resume link cleared.");
      } else if (value) localStorage.setItem(key, value);
      else localStorage.removeItem(key);
      sync();
      window.dispatchEvent(new Event("artha-follow"));
    } catch {
      unavailable();
    }
  }
  return (
    <article>
      <div className="kicker">Your reading list · On this device</div>
      <h2>
        {saved.length
          ? saved.map((x) => x.toUpperCase()).join(" · ")
          : "Keep an eye on India"}
      </h2>
      <div role="status">
        {note}
        {lines.map((x) => (
          <p key={x}>{x}</p>
        ))}
      </div>
      {resume && (
        <Link href={resume}>
          Continue exploring ·{" "}
          {resume.slice(1).replace("/", " · ").replaceAll("-", " ")} →
        </Link>
      )}
      <details onToggle={(e) => expand(e.currentTarget.open)}>
        <summary>
          Manage follows ({saved.length + items.length}) & privacy
        </summary>
        <p>
          Saved on this device. Only public readings, follows and a page
          shortcut. Changes refer to stored readings, not release dates.
        </p>
        {codes.map((k) => (
          <div className="follow-row" key={k}>
            <Link href={"/indicators/" + k}>{labels[k]}</Link>
            <button
              onClick={() =>
                change(flag + k, saved.includes(k) ? undefined : "1")
              }
            >
              {saved.includes(k) ? "Unfollow" : "Follow"} {k.toUpperCase()}
            </button>
          </div>
        ))}
        <Link href="/forecasting/cpi">Follow an issued forecast →</Link>
        {items.map((x) => (
          <div key={x.code + x.id + x.target}>
            <div className="follow-row">
              <button onClick={() => select(x)}>
                Check {x.code.toUpperCase()} #{x.id} · {x.target}
              </button>
              <button
                onClick={() =>
                  change(watchKey, JSON.stringify(items.filter((r) => r !== x)))
                }
              >
                Remove follow
              </button>
            </div>
            {expanded &&
              (selected === x || (!selected && items.length === 1)) && (
                <RecordView item={x} />
              )}
          </div>
        ))}
        <button onClick={() => change()}>
          Clear reading history and follows
        </button>
      </details>
    </article>
  );
}
