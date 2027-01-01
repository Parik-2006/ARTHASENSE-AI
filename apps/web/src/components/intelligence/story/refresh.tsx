"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
export function Refresh() {
  const router = useRouter();
  useEffect(() => {
    let checked = Date.now();
    function check(e?: Event) {
      if (
        !document.hidden &&
        ((e instanceof PageTransitionEvent && e.persisted) ||
          Date.now() - checked >= (e ? 30000 : 300000))
      ) {
        checked = Date.now();
        router.refresh();
      }
    }
    const timer = setInterval(check, 30000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    window.addEventListener("online", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
      window.removeEventListener("online", check);
    };
  }, [router]);
  return null;
}
