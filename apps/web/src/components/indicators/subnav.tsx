"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CONFIG_LIST } from "@/lib/indicators";

/** Exactly four tabs: CPI, WPI, IIP and GDP. */
const ITEMS = [
  ...CONFIG_LIST.map((c) => ({ href: c.path, label: c.shortName })),
  { href: "/indicators/gdp", label: "GDP" },
];

/** Second-level navigation shown on every /indicators page. */
export function IndicatorsSubNav() {
  const pathname = usePathname();
  const [following, set] = useState<string[]>([]);
  useEffect(() => {
    function sync() {
      try {
        set(
          ITEMS.filter(
            (item) =>
              localStorage.getItem(
                "artha.study.follow." + item.href.split("/").at(-1),
              ) === "1",
          ).map((item) => item.href),
        );
      } catch {
        set([]);
      }
    }
    const t = setTimeout(sync, 0);
    window.addEventListener("artha-follow", sync);
    window.addEventListener("storage", sync);
    return () => {
      clearTimeout(t);
      window.removeEventListener("artha-follow", sync);
      window.removeEventListener("storage", sync);
    };
  }, [pathname]);
  return (
    <nav aria-label="Indicators" className="mb-6 border-b border-rule">
      <ul className="-mb-px flex flex-wrap gap-x-5">
        {ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`block border-b-2 py-2 text-sm focus-visible:outline-2 focus-visible:outline-accent ${
                  active
                    ? "border-accent font-medium text-ink"
                    : "border-transparent text-ink-muted hover:text-ink"
                }`}
              >
                {item.label}
                {following.includes(item.href) && (
                  <span aria-hidden="true" title="Following">
                    {" "}
                    ★
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
