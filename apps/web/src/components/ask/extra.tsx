import { useEffect, useRef, useState } from "react";
import { channel } from "@/lib/ask/inference";
import type { Evidence } from "@/lib/ask/evidence";
const run = channel();
export function Extra({ point }: { point: Evidence }) {
  const [pending, set] = useState(false),
    [text, show] = useState("");
  const ref = useRef<AbortController | null>(null);

  useEffect(() => () => ref.current?.abort(), []);
  async function explain() {
    const controller = new AbortController();
    ref.current = controller;
    set(true);
    const result = await run(point, controller.signal);
    if (controller.signal.aborted) return;
    show(
      result
        ? "Device AI selected these verified notes. " + result
        : "Device explanation unavailable. The verified local answer remains above.",
    );
    set(false);
  }
  return (
    <details>
      <summary>Optional on-device explanation</summary>
      <p>
        Uses an already available browser model to arrange checked English notes. No external AI or download request.
      </p>
      {pending ? (
        <button
          onClick={() => {
            ref.current?.abort();
            set(false);
          }}
        >
          Stop
        </button>
      ) : (
        <button onClick={explain}>Try device AI</button>
      )}
      <p role="status">{text}</p>
    </details>
  );
}
