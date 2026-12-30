"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { destination, resumeKey } from "./preferences";
export function Transitions() {
  const path = usePathname(),
    previous = useRef(path);
  useEffect(() => {
    const shortcut = destination(path);
    if (shortcut)
      try {
        localStorage.setItem(resumeKey, shortcut);
      } catch {}
    const main = document.querySelector("main");
    if (!main) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const active = new Map<Element, Animation>();
    function stop() {
      active.forEach((a) => a.cancel());
      active.clear();
    }
    function reveal(el: Element, duration: number, y = 0) {
      if (motion.matches || document.hidden || !el.animate || !el.isConnected)
        return;
      active.get(el)?.cancel();
      const a = el.animate(
        [
          {
            opacity: y ? 0.78 : 0.64,
            transform: y ? "translateY(" + y + "px)" : "none",
          },
          { opacity: 1, transform: "none" },
        ],
        { duration, easing: "ease-out" },
      );
      active.set(el, a);
      a.onfinish = () => {
        if (active.get(el) === a) active.delete(el);
      };
    }
    if (previous.current !== path) reveal(main, 220);
    previous.current = path;
    if (typeof IntersectionObserver === "undefined") return;
    const seen = new WeakSet<Element>();
    const observer = new IntersectionObserver((entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          observer.unobserve(e.target);
          if (e.boundingClientRect.top > 0) reveal(e.target, 340, 6);
        }
      }),
    );

    const selector = "section, .folio, .paper, .morning";
    function visit(root: Node, adding: boolean) {
      if (!(root instanceof HTMLElement)) return;
      function track(el: Element) {
        if (!adding) {
          observer.unobserve(el);
          return;
        }
        if (!seen.has(el)) {
          seen.add(el);
          observer.observe(el);
        }
      }
      if (root.matches(selector)) track(root);
      root.querySelectorAll(selector).forEach(track);
    }
    visit(main, true);
    const changes = new MutationObserver((records) => {
      const numbers = new Set<Element>();
      for (const r of records) {
        const el =
          r.target instanceof Element ? r.target : r.target.parentElement;
        if (!el) continue;
        r.removedNodes.forEach((n) => visit(n, false));
        r.addedNodes.forEach((n) => visit(n, true));
        const result = el.closest(
          ".big,.datum,.reading6,.narrative,.life [aria-live=polite],.instrument .reading",
        );
        if (result && !el.closest("svg")) numbers.add(result);
      }
      numbers.forEach((el) => reveal(el, 165));
    });
    changes.observe(main, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    motion.addEventListener("change", stop);
    return () => {
      changes.disconnect();
      observer.disconnect();
      stop();
      motion.removeEventListener("change", stop);
    };
  }, [path]);
  return null;
}
