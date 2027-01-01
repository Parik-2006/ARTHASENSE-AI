import { compatible, at, type Reading } from "../life/math";
import { rate, type Book } from "./model";
import { shift } from "@/components/research/math";
export function successive(rows: Reading[], start: string) {
  const a = rows.find((r) => r.period === start);
  return rows.filter((r) => r.period > start && compatible(a, r));
}
export function pairs(rows: Reading[]) {
  const first = rows.filter((r, i) =>
    rows.slice(i + 1).some((b) => compatible(r, b) && b.period > r.period),
  );
  return first;
}
export function sharedMonths(w: Book, c: Book) {
  return w.history.filter(
    (r) =>
      Number.isFinite(rate(w, r)) && Number.isFinite(rate(c, at(c, r.period))),
  );
}
export function exactStart(book: Book, end: Reading, n: number) {
  const earlier = at(book, shift(end.period, -n));
  return earlier && compatible(earlier, end) ? earlier.period : null;
}
export function ranked(book: Book, year: string) {
  return book.history
    .filter((o) => o.period.startsWith(year) && Number.isFinite(rate(book, o)))
    .sort((a, b) => rate(book, b)! - rate(book, a)!);
}
export function arc(start: number, share: number) {
  const point = (v: number) =>
    [
      100 + 76 * Math.sin((v * Math.PI) / 50),
      100 - 76 * Math.cos((v * Math.PI) / 50),
    ].join(" ");
  return (
    "M " +
    point(start) +
    " A 76 76 0 " +
    (share > 50 ? 1 : 0) +
    " 1 " +
    point(start + share)
  );
}
