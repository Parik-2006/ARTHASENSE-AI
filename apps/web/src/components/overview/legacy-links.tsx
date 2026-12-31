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
    navigate();
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  return null;
}
