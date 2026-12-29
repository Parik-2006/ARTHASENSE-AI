"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
export default function ErrorPage({ reset }: { reset: () => void }) {
  const [busy, start] = useTransition(),
    router = useRouter();
  return (
    <section className="morning">
      <article role="alert">
        <h1>This page couldn’t load</h1>
        <p>Check your connection and try again.</p>
        <button
          disabled={busy}
          onClick={() =>
            start(() => {
              router.refresh();
              reset();
            })
          }
        >
          {busy ? "Checking…" : "Try again"}
        </button>
      </article>
    </section>
  );
}
