"use client";
import { useState, useEffect, useRef } from "react";
import { lookup } from "./actions";
import { watches, watchKey as key } from "../../layout/preferences";
import { fmt, unit, type Code } from "@/components/research/math";
import { forecastMeta } from "@/lib/forecast-meta";
import { indiaStamp } from "@/lib/presentation";
import { name } from "./rules";
export type Ref = { code: Code; id: number; target: string };

const ident = (x: Ref) => [x.code, x.id, x.target].join("/");
export function Follow({ item }: { item: Ref }) {
  const [items, set] = useState<Ref[]>([]),
    [error, fail] = useState(false),
    [open, show] = useState(false);
  useEffect(() => {
    function sync() {
      try {
        set(watches(localStorage.getItem(key)));
        fail(false);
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
              <Followed
                key={ident(x)}
                initial={ident(x) === ident(item)}
                item={x}
              >
                <button
                  disabled={busy}
                  onClick={() =>
                    update(items.filter((r) => ident(r) !== ident(x)))
                  }
                >
                  Remove follow
                </button>
              </Followed>
            ))}
        </>
      )}
    </section>
  );
}
export function RecordView({ item }: { item: Ref }) {
  const previous = useRef("");
  const [version, refresh] = useState(0);
  return (
    <div role="status">
      <Publication
        previous={previous}
        key={ident(item) + ":" + version}
        item={item}
        retry={() => refresh((v) => v + 1)}
      />
    </div>
  );
}
// Share a pending check across mounted panels. Never cache a completed outcome.
const pending = new Map<string, ReturnType<typeof lookup>>();
export function checkPublication(item: Ref) {
  const k = ident(item);
  let request = pending.get(k);
  if (!request) {
    request = lookup(item.code, item.id, item.target).finally(() =>
      pending.delete(k),
    );
    pending.set(k, request);
  }
  return request;
}
function Publication({
  item,
  retry,
  previous,
}: {
  item: Ref;
  retry: () => void;
  previous: { current: string };
}) {
  const [changed, mark] = useState(false);
  const [record, set] = useState<Awaited<ReturnType<typeof lookup>>>();
  useEffect(() => {
    let live = true;
    checkPublication(item)
      .then((x) => {
        if (!live) return;
        if (x) {
          const signature = JSON.stringify(x.events);
          const prefix = ident(item) + ":";
          mark(
            previous.current.startsWith(prefix) &&
              previous.current !== prefix + signature,
          );
          previous.current = prefix + signature;
        }
        set(x);
      })
      .catch(() => {
        if (live) set(null);
      });
    return () => {
      live = false;
    };
  }, [item, previous]);
  if (!record)
    return (
      <p>
        {record === null ? (
          <>
            Record unavailable. <button onClick={retry}>Retry status</button>
          </>
        ) : (
          "Checking publication…"
        )}
      </p>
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
      <button onClick={retry}>Refresh status</button>
      {changed && (
        <p>Publication evidence changed since your last check here.</p>
      )}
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

function Followed({
  item,
  initial,
  children,
}: {
  item: Ref;
  initial: boolean;
  children: React.ReactNode;
}) {
  const [open, set] = useState(initial);
  return (
    <details open={open} onToggle={(e) => set(e.currentTarget.open)}>
      <summary>
        {item.code.toUpperCase()} ·{" "}
        {forecastMeta(item.code).period(item.target, true)} · #{item.id}
      </summary>
      {open && <RecordView item={item} />}
      {children}
    </details>
  );
}
