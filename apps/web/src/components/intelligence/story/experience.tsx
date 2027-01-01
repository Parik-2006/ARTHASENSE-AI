"use client";
import { useMemo, useEffect, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Payload } from "./load";
import { decode } from "../life/pack";
import { selection } from "./model";
import { Today } from "./today";
import { Briefing } from "./briefing";
import { Travel } from "./travel";
import { Questions } from "./questions";
export function Experience({ data }: { data: Payload }) {
  const books = useMemo(
    () =>
      data.map(({ packed, ...details }) => ({ ...decode(packed), ...details })),
    [data],
  );
  const params = useSearchParams(),
    router = useRouter(),
    [pending, start] = useTransition();
  const initial = selection(params.get("indicator") ?? params.get("topic"));
  useEffect(() => {
    function check() {
      const h = location.hash;
      if (h === "#gdp-analysis" || h === "#revisions")
        location.replace("/intelligence/research" + h);
      else if (h === "#travel")
        document.getElementById("travel")?.scrollIntoView();
    }
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, []);
  const missing = books.filter((s) => !s.history.length || s.missingRates);
  return (
    <>
      {missing.length > 0 && (
        <div role="alert">
          Some readings or published rates are unavailable for{" "}
          {missing.map((s) => s.code.toUpperCase()).join(", ")}.{" "}
          <button
            disabled={pending}
            onClick={() => start(() => router.refresh())}
          >
            {pending ? "Checking…" : "Retry"}
          </button>{" "}
          <a href="/status">Check sources</a>
        </div>
      )}
      <Today key={initial} books={books} initial={initial} />
      <Briefing books={books} />
      <Travel books={books} />
      <Questions />
      <nav aria-label="Further research">
        <a href="/intelligence/history#changes">Historical levels & bases</a>
        <a href="/intelligence/history#compare">Quarterly comparison</a>
        <a href="/intelligence/research">GDP, revisions & forecast research</a>
        <a href="/status#archive">Sources & downloads</a>
      </nav>
    </>
  );
}
