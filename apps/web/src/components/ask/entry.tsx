"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
export function AskEntry() {
  const path = usePathname();
  if (path === "/ask" || path === "/") return null;
  const code = path.match(/^\/(?:indicators|forecasting)\/(cpi|gdp|wpi|iip)$/)?.[1];
  const topic = /^\/(forecasting|report-card)/.test(path)
    ? "forecast"
    : path === "/scenarios"
      ? "salary"
      : path === "/methodology"
        ? "guide"
        : path === "/status"
          ? "source"
          : "reading";
  return (
    <aside className="mt-8 rounded-xl border border-rule bg-surface p-5">
      <Link
        prefetch={false}
        className="font-semibold text-accent underline"
        href={"/ask?topic=" + topic + (code ? "&series=" + code : "")}
      >
        Ask ArthaSense · {code?.toUpperCase()}{" "}
        {topic === "forecast"
          ? "Explore forecast evidence"
          : topic === "salary"
            ? "Try a private projection"
            : "Explore the evidence"}{" "}
        →
      </Link>
    </aside>
  );
}
