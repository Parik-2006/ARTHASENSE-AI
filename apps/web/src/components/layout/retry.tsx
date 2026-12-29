"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
export function Retry({
  label = "Refresh local release status",
}: { label?: string } = {}) {
  const [busy, start] = useTransition(),
    router = useRouter();
  return (
    <button
      className="underline text-accent py-3"
      disabled={busy}
      onClick={() => start(() => router.refresh())}
    >
      {busy ? "Checking…" : label}
    </button>
  );
}
