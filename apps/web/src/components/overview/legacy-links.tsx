"use client";
import { useEffect } from "react";

const destinations = new Map([
  ["#changes", "/intelligence/history#changes"],
  ["#compare", "/intelligence/history#compare"],
  ["#outlook", "/forecasting"],
  ["#buy", "/scenarios#buy"],
]);

export function LegacyLinks() {
  useEffect(() => {
    function navigate() {
      const destination = destinations.get(location.hash);
      if (destination) location.replace(destination);
    }
    // Let streamed boundaries finish before leaving the document.
    // Interrupting the stream during hydration can abort pending panels.
    if (document.readyState === "complete") navigate();
    else window.addEventListener("load", navigate, { once: true });
    window.addEventListener("hashchange", navigate);
    return () => {
      window.removeEventListener("load", navigate);
      window.removeEventListener("hashchange", navigate);
    };
  }, []);
  return null;
}
