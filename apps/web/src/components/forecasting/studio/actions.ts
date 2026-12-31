"use server";
import { createHash, randomInt } from "node:crypto";
import { readHistory } from "../../intelligence/life/data";
import { apiGet } from "@/lib/api";
import { validRuns, validHistory } from "@/components/research/validation";
import {
  codes,
  shift,
  type Code,
  type Run,
  type Point,
} from "@/components/research/math";
import {
  eligible,
  match,
  models,
  score,
  validGuess,
  windowAt,
  issued,
  publicationErrors,
  type Mode,
  type Round,
  type RoundSpec,
} from "./rules";

async function read(code: Code, only = false) {
  if (
    !codes.includes(code) ||
    process.env.NEXT_PUBLIC_ARTHASENSE_LOCAL_FIXTURES === "1"
  )
    return null;
  const url = "/api/v1/research/" + code;
  const [e, h] = await Promise.all([
    apiGet(url + "/evidence" + (only ? "?issued_only=true" : ""), {
      attempts: 1,
    }),
    only ? null : readHistory(code),
  ]);
  if (e.status !== 200 || !validRuns(e.body)) return null;
  if (only) return { runs: e.body, history: [] };
  if (!h || h.status !== 200 || !validHistory(h.body, code)) return null;
  return { runs: e.body, history: h.body.history };
}
function token(code: Code, r: Run, p: Point) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        code,
        r.snapshot,
        r.origins,
        r.id,
        r.model,
        r.horizon,
        p.origin,
        p.target,
      ]),
    )
    .digest("hex");
}
async function pool(spec: RoundSpec) {
  if (
    !spec ||
    !models.includes(spec.model) ||
    ![1, 3, 6, 12].includes(spec.h) ||
    spec.code === "gdp"
  )
    return null;
  const data = await read(spec.code);
  const run = data?.runs.find(
    (r) =>
      r.horizon === spec.h &&
      r.model === spec.model &&
      eligible(spec.code, r, data.history),
  );
  if (!data || !run) return null;
  return {
    run,
    history: data.history,
    items: run.rows.map((p) => ({ p, key: token(spec.code, run, p) })),
  };
}
export async function startRound(
  spec: RoundSpec,
  seen: string[],
): Promise<Round | null> {
  if (
    !Array.isArray(seen) ||
    seen.length > 4000 ||
    !seen.every((x) => typeof x === "string" && x.length === 64)
  )
    return null;
  const found = await pool(spec);
  if (!found) return null;
  const available = found.items.filter((x) => !seen.includes(x.key));
  if (!available.length) return null;
  const { key, p } = available[randomInt(available.length)];
  return {
    code: spec.code,
    h: spec.h,
    model: spec.model,
    origin: p.origin,
    target: p.target,
    token: key,
    base: spec.code === "cpi" ? "2024" : "2022-23",
    size: found.items.length,
    history: windowAt(found.history, p.origin),
  };
}
export async function reveal(
  spec: RoundSpec,
  key: string,
  mode: Mode,
  guess: string,
) {
  if (typeof key !== "string" || key.length !== 64 || !validGuess(mode, guess))
    return null;
  const data = await pool(spec);
  const p = data?.items.find((x) => x.key === key)?.p;
  const origin = data?.history.find((x) => x.period === p?.origin);
  const target = data?.history.find((x) => x.period === p?.target);
  if (!data || !origin || !target || !p || p.actual == null) return null;
  const result = score(
    spec.code,
    mode,
    guess,
    origin.value,
    p.prediction,
    p.actual,
  );
  return result
    ? { ...result, key, run: data.run.id, release: target.release }
    : null;
}
export async function replay(code: Code, first: number, second: number) {
  if (![first, second].every(Number.isSafeInteger) || code === "gdp")
    return null;
  const data = await read(code);
  const a = data?.runs.find((r) => r.id === first),
    b = data?.runs.find((r) => r.id === second);
  if (
    !data ||
    !a ||
    !b ||
    !eligible(code, a, data.history) ||
    !eligible(code, b, data.history) ||
    !match(a, b)
  )
    return null;
  const naive = data.runs.find(
    (r) =>
      r.model === "naive" &&
      eligible(code, r, data.history) &&
      (r.id === first || match(a, r)),
  );
  return {
    suite: a.suite,
    history: data.history
      .filter((r) => r.period <= a.rows.at(-1)!.origin)
      .slice(-70)
      .map((x) => ({ date: x.period, value: x.value })),
    points: a.rows.map((p, i) => ({
      origin: p.origin,
      target: p.target,
      actual: p.actual!,
      a: p.prediction,
      b: b.rows[i].prediction,
      naive: naive?.rows[i].prediction ?? null,
    })),
  };
}
export async function lookup(code: Code, id: number, target: string) {
  if (
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    typeof target !== "string" ||
    !/^\d{4}-\d\d-01$/.test(target)
  )
    return null;
  const r = (await read(code, true))?.runs.find((x) => x.id === id);
  if (!r) return null;
  const rows = issued(r, target).filter(
    (p) =>
      p.step >= 1 &&
      p.step <= r.horizon &&
      shift(p.origin, p.step * (code === "gdp" ? 3 : 1)) === p.target,
  );
  const first = rows[0];
  if (!first || rows.some((x) => x.prediction !== first.prediction))
    return null;
  const errors = publicationErrors(rows, r.issued);
  return {
    code,
    id,
    target,
    model: r.model,
    at: r.issued,
    estimate: first.prediction,
    lo: first.lo80,
    hi: first.hi80,
    events: rows.map((p, i) => {
      const error = errors[i];
      return {
        status: p.status,
        date: p.publication,
        error,
        value: error == null ? null : p.actual,
      };
    }),
  };
}

import { dailySpec, dailyIndex, indiaDay } from "../../layout/daily";
export async function discovery() {
  const day = indiaDay(Date.now()),
    spec = dailySpec(day);
  const found = await pool(spec);
  if (!found) return null;
  const rows = found.items
    .slice()
    .sort((a, b) => a.p.origin.localeCompare(b.p.origin));
  // Keep the deterministic draw, except when it would give away a headline.
  const latest = found.history.at(-1)?.period;
  const choices = rows.filter(({ p }) => p.target !== latest);
  const item = rows[dailyIndex(day, rows.length)];
  const selected = item?.p.target === latest ? choices[dailyIndex(day, choices.length)] : item;
  if (!selected) return null;
  const last = found.history.find((x) => x.period === selected.p.origin);
  if (!last) return null;
  return {
    day,
    spec,
    origin: selected.p.origin,
    target: selected.p.target,
    start: last.value,
    key: selected.key,
  };
}
