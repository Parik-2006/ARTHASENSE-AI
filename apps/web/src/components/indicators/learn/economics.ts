import type { ViewKey } from "@/lib/indicator-view";
import {
  num,
  period,
  step,
  type Sample,
} from "@/components/overview/pulse-data";
export type Row = Sample & {
  status?: string | null;
  back?: boolean;
  peer?: number | null;
};
export type Group = { key: string; label: string; rows: Row[] };
export type Story = {
  id: ViewKey;
  base: string;
  rows: Row[];
  groups: Group[];
  back?: Row[];
};
export const fmt = (v?: number | null, suffix = "%") =>
  v == null ? "Unavailable" : num(v) + suffix;
export const amount = (v: number) =>
  v.toLocaleString("en-IN", { style: "currency", currency: "INR" });
export const level = (id: ViewKey, v: number | null) =>
  v === null
    ? "Unavailable"
    : id === "gdp"
      ? "₹" + num(v) + " crore"
      : num(v) + " points";
export function basket(input: string, a?: Row, b?: Row) {
  const value = Number(input);
  if (
    !/^\d+(\.\d{1,2})?$/.test(input) ||
    value <= 0 ||
    value > 1e10 ||
    !a?.level ||
    a.level <= 0 ||
    !b?.level ||
    b.level <= 0 ||
    a.n > b.n
  )
    return null;
  const ratio = b.level / a.level;
  return {
    later: value * ratio,
    earlier: value / ratio,
    change: (ratio - 1) * 100,
  };
}
export function compatible(
  back: Row[],
  rows: Row[],
  base: string,
  backBase?: string,
) {
  return base === "2024" && backBase === base
    ? [
        ...back
          .filter((r) => r.n < 2025 * 12 && r.n < (rows[0]?.n ?? 0))
          .map((r) => ({ ...r, back: true })),
        ...rows,
      ]
    : rows;
}
export function pair(rows: Row[], peer: Row[]) {
  const rates = new Map(peer.map((r) => [r.n, r.rate]));
  return rows.map((r) => ({ ...r, peer: rates.get(r.n) ?? null }));
}
export function common(rows: Row[]) {
  return rows.filter((r) => r.rate != null && r.peer != null);
}
export function scope(rows: Row[], months: number) {
  const end = rows.at(-1)?.n;
  return !months || end == null ? rows : rows.filter((r) => r.n > end - months);
}
export function explain(id: ViewKey, row: Row, prior?: Row) {
  const subject = {
    gdp: "Real output",
    cpi: "The average household basket",
    wpi: "The wholesale goods basket",
    iip: "Industrial production",
  }[id];
  const v = row.rate;
  if (v == null) return "The annual change is unavailable for this period.";
  let line =
    subject +
    " was " +
    (v === 0
      ? "unchanged"
      : fmt(Math.abs(v)) + (v > 0 ? " higher" : " lower")) +
    " than in " +
    period(id, row.n - 12) +
    ".";
  if (
    prior?.rate != null &&
    prior.n === row.n - step(id) &&
    v > 0 &&
    prior.rate > 0 &&
    v !== prior.rate
  )
    line +=
      " " +
      (id === "cpi" || id === "wpi" ? "Inflation" : "Growth") +
      (v < prior.rate ? " slowed." : " picked up.");
  return line;
}
export const parts = [
  "agriculture",
  "mining",
  "manufacturing",
  "electricity",
  "construction",
  "trade",
  "financial",
  "public",
];
export function sectors(groups: Group[], n: number) {
  const entries = groups.map((g) => ({
    ...g,
    now: g.rows.find((r) => r.n === n),
  }));
  const total = entries.find((r) => r.key === "total")?.now?.level;
  const list = entries.filter((r) => parts.includes(r.key));
  // Each crore observation including the total may be rounded by half a crore.
  const valid =
    total != null &&
    total > 0 &&
    list.length === 8 &&
    new Set(list.map((x) => x.key)).size === 8 &&
    list.every((g) => g.now?.level != null && g.now.level >= 0) &&
    Math.abs(list.reduce((v, g) => v + g.now!.level!, 0) - total) <= 4.5;
  return list.map((g) => ({
    ...g,
    share: valid ? (100 * g.now!.level!) / total : null,
  }));
}
export function heat(v: number | null | undefined) {
  return v == null ? "missing" : v === 0 ? "flat" : v > 0 ? "up" : "down";
}
export function stamp(story: Story) {
  const last = story.rows.at(-1)!;
  return { base: story.base, n: last.n, level: last.level, rate: last.rate };
}
export type Stamp = ReturnType<typeof stamp>;
export function since(story: Story, old?: Stamp) {
  if (!old) return "First visit on this browser.";
  const latest = stamp(story);
  if (old.base !== latest.base)
    return "Base changed. Earlier levels are not compared.";
  if (old.n > latest.n) return "This snapshot is older than your last view.";
  const past = story.rows.find((r) => r.n === old.n);
  const revision =
    past &&
    ((old.level != null && past.level != null && old.level !== past.level) ||
      (old.rate != null && past.rate != null && old.rate !== past.rate));
  const count = story.rows.filter(
    (r) => r.n > old.n && (r.level != null || r.rate != null),
  ).length;
  return [
    count
      ? count +
        " newer period" +
        (count === 1 ? "" : "s") +
        " since " +
        period(story.id, old.n) +
        "."
      : revision
        ? ""
        : "No newer period since your last visit.",
    count && old.rate != null && latest.rate != null
      ? "Annual rate at last visit " +
        fmt(old.rate) +
        " · now " +
        fmt(latest.rate) +
        "."
      : "",
    revision
      ? "Updated values for " + period(story.id, old.n) + ". Check revisions."
      : "",
  ]
    .join(" ")
    .trim();
}
