import type { Evidence } from "@/lib/ask/evidence";
import { describe } from "@/lib/ask/answer";
export function Citation({
  point: p,
  open = false,
  label = "Inspect evidence",
}: {
  point: Evidence;
  label?: string;
  open?: boolean;
}) {
  const { proof, source, derived } = p;
  const url = [source.url, source.publisherUrl].find((v) => v && /^https:\/\/(?:[\w-]+\.)*gov\.in\//.test(v + "/"));
  return (
    <details open={open}>
      <summary>
        {label} · {derived ? "Calculated from official data" : "Official reading"}
      </summary>
      <strong>{describe(p)}</strong>
      <p>
        {source.publisher} · {p.frequency} · Base {source.baseYear}
      </p>
      <p>
        Published {proof.publishedAt ?? "date unavailable"} · Retrieved {proof.retrievedAt} ·{" "}
        {proof.status || "Revision status unavailable"}
      </p>
      <small>{p.id}</small>
      {derived && (
        <p>
          100 × ({derived.end} − {derived.start}) / {derived.start}. Starting point {derived.from} ·{" "}
          {derived.proof.releaseKey}
        </p>
      )}
      {source.limitations.map((x) => (
        <p key={x}>{x}</p>
      ))}
      {url && (
        <a href={url} target="_blank" rel="noopener noreferrer">
          Open publisher ↗
        </a>
      )}
    </details>
  );
}
