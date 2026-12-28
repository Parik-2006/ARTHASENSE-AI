"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "./theme-toggle";
import { isActive, NAV_ITEMS, type NavItem } from "@/lib/nav";

const [
  overview,
  indicators,
  forecasts,
  intelligence,
  report,
  scenarios,
  methods,
] = NAV_ITEMS;
const status = { href: "/status", label: "Data & releases" };
const groups = [
  {
    label: "Economy",
    items: [
      indicators,
      ...["GDP", "CPI", "WPI", "IIP"].map((label) => ({
        label,
        href: "/indicators/" + label.toLowerCase(),
      })),
    ],
  },
  {
    label: "Forecasting",
    items: [
      forecasts,
      { label: "Forecast Explorer", href: "/forecasting/cpi" },
      { label: "Model comparison", href: "/forecasting/comparison" },
      report,
      { label: "Experiments", href: "/forecasting/experiments" },
    ],
  },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState("");
  const header = useRef<HTMLElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    function outside(event: Event) {
      if (
        !(event.target instanceof Element) ||
        !event.target.closest(".nav-group")
      )
        setOpen("");
    }
    function resize() {
      if (trigger.current?.offsetWidth === 0) drawer.current?.close();
      else setOpen("");
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    window.addEventListener("resize", resize);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("resize", resize);
    };
  }, []);
  function link(item: NavItem) {
    if (item.label === "Forecast Explorer") {
      const active = pathname.match(
        /^\/(?:indicators|forecasting)\/(cpi|iip|wpi|gdp)$/,
      );
      if (active) item = { ...item, href: "/forecasting/" + active[1] };
    }
    const selected = pathname === item.href;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={selected ? "page" : undefined}
        onClick={() => {
          setOpen("");
          drawer.current?.close();
        }}
      >
        {item.label}
      </Link>
    );
  }

  return (
    <header
      ref={header}
      className="mast"
      onKeyDown={(e) => {
        if (open && e.key === "Escape") {
          header.current
            ?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')
            ?.focus();
          setOpen("");
        }
      }}
    >
      <div className="frame mast-row">
        <Link href="/" aria-label="ArthaSense AI home" className="brand">
          <Image src="/brand.webp" unoptimized width={58} height={34} alt="" />
          <span>ArthaSense</span>
          <small>AI</small>
        </Link>
        <nav className="desktop-nav" aria-label="Primary">
          {link(overview)}
          {groups.map(({ label, items }) => (
            <div key={label} className="nav-group">
              <button
                type="button"
                data-active={items.some((i) => isActive(pathname, i.href))}
                aria-expanded={open === label}
                aria-controls={"links-" + label}
                onClick={() => setOpen(open === label ? "" : label)}
              >
                {label}
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="m4 6 4 4 4-4" />
                </svg>
              </button>
              <div
                className="nav-list"
                hidden={open !== label}
                id={"links-" + label}
              >
                {items.map(link)}
              </div>
            </div>
          ))}
          {[intelligence, scenarios, methods].map(link)}
        </nav>
        <div className="mast-actions">
          <div className="release-link">{link(status)}</div>
          <ThemeToggle />
          <button
            ref={trigger}
            type="button"
            aria-haspopup="dialog"
            aria-controls="mobile-nav"
            className="menu-trigger"
            onClick={() => drawer.current?.showModal()}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 6h18M3 12h18M3 18h18" />
            </svg>
            <span className="sr-only">Menu</span>
          </button>
        </div>
      </div>
      <dialog
        id="mobile-nav"
        ref={drawer}
        aria-label="Navigation"
        onClose={() => trigger.current?.focus()}
        onClick={(e) => {
          if (e.target === drawer.current) drawer.current.close();
        }}
      >
        <div>
          <div className="drawer-title">
            Navigation
            <button onClick={() => drawer.current?.close()}>Close</button>
          </div>
          <nav aria-label="Primary">
            {link(overview)}
            {groups.map(({ label, items }) => (
              <section key={label}>
                <h2>{label}</h2>
                {items.map(link)}
              </section>
            ))}
            <section>
              <h2>Research</h2>
              {[intelligence, scenarios, methods, status].map(link)}
            </section>
          </nav>
        </div>
      </dialog>
    </header>
  );
}
