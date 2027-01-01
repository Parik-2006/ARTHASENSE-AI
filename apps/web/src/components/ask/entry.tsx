"use client";
import { usePathname, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
const Panel = dynamic(() => import("./panel").then((m) => m.Panel), {
  loading: () => <p role="status">Opening local answers…</p>,
});
export function AskEntry() {
  const path = usePathname(),
    params = useSearchParams();
  const ref = useRef<HTMLDialogElement>(null);
  const [open, set] = useState(false);
  if ((["/forecasting","/forecasting/cpi","/forecasting/wpi"].includes(path) && params.get("view") !== "research") || ["/", "/ask", "/intelligence", "/intelligence/explorer"].includes(path)) return null;
  const series = path.split("/").at(-1) ?? "";
  const candidate = params.get("indicator") ?? "";
  const code = /^(cpi|iip|gdp|wpi)$/.test(series) ? series : /^(cpi|iip|gdp|wpi)$/.test(candidate) ? candidate : "";
  const model = params.get("model") ?? "";
  const topic = /^\/(forecasting|report-card)/.test(path)
    ? "Explain forecasts " + (/^(naive|snaive|rf|ets|drift|arima|sarima|xgboost)$/.test(model) ? model : "")
    : path === "/scenarios"
      ? "Salary vs inflation"
      : path === "/methodology"
        ? "Explain methodology"
        : path === "/status"
          ? "Source of CPI"
          : code
            ? "Why did this change?"
            : "How is India doing?";
  const prompt = code
    ? topic === "Why did this change?"
      ? "Why did " + code.toUpperCase() + " change?"
      : topic + " " + code.toUpperCase()
    : topic;
  return (
    <aside className="mt-8 rounded-xl border border-rule bg-surface p-4">
      <button
        className="cursor-pointer font-semibold text-accent underline min-h-11"
        onClick={() => {
          set(true);
          ref.current?.showModal();
        }}
      >
        Ask about this {code.toUpperCase()} · ArthaSense →
      </button>
      <dialog
        aria-label="Ask Anywhere"
        ref={ref}
        onClose={() => set(false)}
        className="fixed inset-y-0 ml-auto h-dvh max-h-dvh max-w-full w-2xl overflow-auto bg-bg p-4 text-ink backdrop:bg-black/40"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between bg-bg py-2">
          <strong>Ask ArthaSense</strong>
          <button className="min-h-11 cursor-pointer text-accent" onClick={() => ref.current?.close()}>
            Close panel ×
          </button>
        </div>
        {open && <Panel key={path} prompt={prompt} />}
      </dialog>
    </aside>
  );
}
