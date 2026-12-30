import type { Obs } from "./math";

// The release calendar and the time our archive received a document are different clocks.
export function asPublished(rows: Obs[], day: string) {
  const end = Date.parse(day + "T23:59:59.999+05:30");
  const first = rows[0];
  if (
    !first ||
    !Number.isFinite(end) ||
    rows.some(
      (r) =>
        r.series !== first.series ||
        r.period !== first.period ||
        r.base !== first.base ||
        r.unit !== first.unit,
    )
  )
    return;
  const known = rows
    .filter((r) => r.published && Date.parse(r.published) <= end)
    .sort((a, b) => Date.parse(a.published!) - Date.parse(b.published!));
  const last = known.at(-1);
  if (
    !last ||
    known.some(
      (r) =>
        Date.parse(r.published!) === Date.parse(last.published!) &&
        r.value !== last.value,
    )
  )
    return;
  if (rows.some((r) => !r.published && !known.some((k) => k.value === r.value)))
    return;
  return last;
}
