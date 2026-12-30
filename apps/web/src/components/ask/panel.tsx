import { useEffect, useState } from "react";
import type { Collection } from "@/lib/ask/evidence";
import { Conversation } from "./conversation";
import "@/app/ask/ask.css";
export function Panel({ prompt }: { prompt: string }) {
  const [data, set] = useState<Collection[]>();
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/ask/catalogue", { signal: ctrl.signal })
      .then((r) => r.json())
      .then((rows) => {
        if (!ctrl.signal.aborted) set(Array.isArray(rows) ? rows : []);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) set([]);
      });
    return () => ctrl.abort();
  }, []);
  return (
    <div className="ask">
      {data ? <Conversation data={data} initial={prompt} /> : <p role="status">Reading published evidence…</p>}
    </div>
  );
}
