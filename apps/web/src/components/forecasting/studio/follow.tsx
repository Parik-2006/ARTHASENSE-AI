"use client";
import { useState, useEffect } from "react";
import { lookup } from "./actions";
import { codes, fmt, unit, type Code } from "@/components/research/math";
import { forecastMeta } from "@/lib/forecast-meta";
import { indiaStamp } from "@/lib/presentation";
import { name } from "./rules";
export type Ref = { code: Code; id: number; target: string };
const key = "artha.forecasts.v1";
const ident = (x: Ref) => [x.code, x.id, x.target].join("/");
export function Follow({ item }: { item: Ref }) {
  const [items, set] = useState<Ref[]>([]),
    [error, fail] = useState(false),
    [open, show] = useState(false);
  useEffect(() => {
    function sync() {
      try {
        const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
        if (Array.isArray(saved))
          set(
            saved
              .filter(
                (x) =>
                  x &&
                  codes.includes(x.code) &&
                  Number.isSafeInteger(x.id) &&
                  /^\d{4}-\d\d-01$/.test(x.target),
              )
              .slice(0, 160)
              .map(({ code, id, target }) => ({ code, id, target })),
          );
      } catch {
        fail(true);
      }
    }
    const timer = setTimeout(sync, 0);
    window.addEventListener("storage", sync);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("storage", sync);
    };
  }, []);
  function update(list: Ref[]) {
    try {
      localStorage.setItem(key, JSON.stringify(list));
      set(list);
    } catch {
      fail(true);
    }
  }
  const has = items.some((x) => ident(x) === ident(item));
  const [busy, work] = useState(false),
    [missing, warn] = useState(false);
  return (
    <section className="studio paper">
      <h2>Did the forecast come true?</h2>
      <p>
        Keep the issued forecast on your watchlist. Only the indicator, run and
        target are saved in this browser.
      </p>
      {error ? (
        <p role="status">Storage unavailable. Forecasts still work.</p>
      ) : (
        <>
          <div className="fline">
            <button
              disabled={busy}
              onClick={async () => {
                if (has) {
                  update(items.filter((x) => ident(x) !== ident(item)));
                  return;
                }
                work(true);
                warn(false);
                try {
                  const r = await lookup(item.code, item.id, item.target);
                  if (!r || r.events.some((e) => e.status === "excluded"))
                    warn(true);
                  else {
                    update([...items, item]);
                    show(true);
                  }
                } catch {
                  warn(true);
                } finally {
                  work(false);
                }
              }}
            >
              {has ? "Unfollow forecast" : "Follow this forecast"}
            </button>
            <button aria-expanded={open} onClick={() => show(!open)}>
              Followed forecasts ({items.length})
            </button>
            {items.length > 0 && (
              <button disabled={busy} onClick={() => update([])}>
                Clear followed forecasts
              </button>
            )}
          </div>
          {missing && <p role="alert">Eligible issued record unavailable.</p>}
          {open &&
            items.map((x) => (
              <details key={ident(x)} open={ident(x) === ident(item)}>
                <summary>
                  {x.code.toUpperCase()} ·{" "}
                  {forecastMeta(x.code).period(x.target, true)} · #{x.id}
                </summary>
                <RecordView item={x} />
                <button
                  disabled={busy}
                  onClick={() =>
                    update(items.filter((r) => ident(r) !== ident(x)))
                  }
                >
                  Remove follow
                </button>
              </details>
            ))}
        </>
      )}
    </section>
  );
}
export function RecordView({ item }: { item: Ref }) {
  const [record, set] = useState<Awaited<ReturnType<typeof lookup>>>();
  useEffect(() => {
    let live = true;
    lookup(item.code, item.id, item.target)
      .then((x) => {
        if (live) set(x);
      })
      .catch(() => {
        if (live) set(null);
      });
    return () => {
      live = false;
    };
  }, [item]);
  if (!record)
    return (
      <p>{record === null ? "Record unavailable" : "Checking publication…"}</p>
    );
  return (
    <>
      <p>
        {name(record.model)} · issued {indiaStamp(record.at)} ·{" "}
        {fmt(record.estimate)} {unit(record.code)}{" "}
        {record.lo != null &&
          record.hi != null &&
          " · 80% interval " + fmt(record.lo) + " – " + fmt(record.hi)}
      </p>
      {record.events.map((e, i) => (
        <p key={i}>
          {e.status === "pending"
            ? "Awaiting official release"
            : e.error == null
              ? "Publication evidence incomplete or excluded"
              : (e.status === "revised" ? "Revision" : "Initial publication") +
                " · " +
                indiaStamp(e.date!) +
                " · " +
                fmt(e.value) +
                " · absolute error " +
                fmt(e.error) +
                " " +
                unit(record.code)}
        </p>
      ))}
    </>
  );
}
