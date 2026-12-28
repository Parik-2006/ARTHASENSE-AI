import { vi, describe, it, expect } from "vitest";
import {
  direction,
  score,
  eligible,
  validGuess,
  windowAt,
  match,
  issued,
  eventError,
  tolerance,
} from "./rules";
import {
  shift,
  type Run,
  type Obs,
  type Point,
} from "@/components/research/math";
const start = "2024-01-01";
const history = Array.from(
  { length: 13 },
  (_, i) =>
    ({
      period: shift(start, i),
      value: 100 + i,
      frequency: "monthly",
      base: "2024",
    }) as Obs,
);
const rows = history.slice(1).map(
  (r, i) =>
    ({
      origin: history[i].period,
      target: r.period,
      actual: r.value,
      prediction: r.value + 1,
      status: "retrospective",
      step: 1,
    }) as Point,
);
const run = {
  kind: "backtest",
  state: "completed",
  metrics: { mae: 1 },
  suite: "v4_linked",
  model: "rf",
  horizon: 1,
  inputs: ["verified"],
  snapshot: "snapshot",
  origins: "known",
  counts: {
    successful: 12,
    eligible: 12,
    failed: 0,
    attempted: 12,
    candidate: 12,
  },
  rows,
} as unknown as Run;
describe("Replay boundaries", () => {
  it("accepts complete matched records", () =>
    expect(eligible("cpi", run, history)).toBe(true));
  it("withholds GDP rankings", () =>
    expect(eligible("gdp", run, history)).toBe(false));
  it.each([
    { actual: null },
    { actual: 32 },
    { prediction: Infinity },
    { target: start },
    { origin: start },
    { status: "pending" },
    { step: 3 },
  ])("rejects invalid rows %j", (patch) =>
    expect(
      eligible(
        "cpi",
        { ...run, rows: [...rows.slice(0, 11), { ...rows[11], ...patch }] },
        history,
      ),
    ).toBe(false),
  );
  it("retains context only through origin", () =>
    expect(windowAt(history, start)).toEqual([{ date: start, value: 100 }]));
  it("requires matching model pairs", () => {
    const other = { ...run, model: "naive" };
    expect(match(run, other)).toBe(true);
    for (const patch of [
      { snapshot: "other" },
      { horizon: 3 },
      { suite: "other" },
      { origins: null },
      { seed: 3 },
      { rows: rows.slice(1) },
      { model: "rf" },
    ])
      expect(match(run, { ...other, ...patch })).toBe(false);
  });
  it("uses half a reporting unit", () => {
    expect(direction(100.005, 100, tolerance("cpi"))).toBe("About the same");
    expect(direction(99.94, 100, tolerance("iip"))).toBe("Lower");
  });
  it.each(["", "-1", "NaN", "1e6", "1.0000001", "0", "Infinity"])(
    "rejects invalid estimate %s",
    (v) => expect(validGuess("value", v)).toBe(false),
  );
  it("uses direction for both players", () => {
    expect(score("cpi", "direction", "Higher", 100, 110, 101)?.winner).toBe(
      "Tie",
    );
    expect(score("cpi", "direction", "Lower", 100, 102, 99)?.winner).toBe(
      "You",
    );
  });
  it("uses equal numerical errors", () => {
    expect(score("cpi", "value", "99", 100, 101, 100)?.winner).toBe("Tie");
    expect(score("cpi", "value", "90", 100, 101, 100)?.gap).toBe(9);
  });
  it("separates historical fits from issuance", () => {
    expect(issued(run, rows[0].target)).toEqual([]);
    expect(
      issued({ ...run, kind: "forecast", cutoff: start }, rows[0].target),
    ).toHaveLength(1);
  });
  it("requires the release after issue", () => {
    for (const status of ["published", "revised"]) {
      const p = { ...rows[0], publication: "2024-03-01", status };
      expect(eventError(p, start)).toBe(1);
      expect(eventError(p, p.publication)).toBeNull();
      expect(eventError({ ...p, status: "unverified" }, start)).toBeNull();
    }
  });
});

vi.mock("@/lib/api", () => ({ apiGet: vi.fn() }));
vi.mock("@/components/research/validation", () => ({
  validRuns: () => true,
  validHistory: () => true,
}));
import { apiGet } from "@/lib/api";
import { startRound, reveal } from "./actions";
it("returns only the cutoff window, excludes seen keys and rechecks before reveal", async () => {
  vi.stubEnv("NEXT_PUBLIC_ARTHASENSE_LOCAL_FIXTURES", "0");
  try {
    const spec = { code: "cpi", model: "rf", h: 1 } as const;
    const api = vi.mocked(apiGet);
    api.mockImplementation(
      async (path) =>
        ({
          status: 200,
          body: path.endsWith("history") ? { history } : [run],
        }) as never,
    );
    const r = await startRound(spec, []);
    expect(Object.keys(r!).sort()).toEqual([
      "base",
      "code",
      "h",
      "history",
      "model",
      "origin",
      "size",
      "target",
      "token",
    ]);
    expect(r!.history.at(-1)?.date).toBe(r!.origin);
    expect(r!.history.every((x) => x.date < r!.target)).toBe(true);
    expect((await startRound(spec, [r!.token]))?.token).not.toBe(r!.token);
    expect(await reveal(spec, "", "direction", "Higher")).toBeNull();
    expect(await reveal(spec, r!.token, "direction", "Higher")).toMatchObject({
      winner: "Tie",
    });
    api.mockResolvedValue({ status: 503 } as never);
    expect(await reveal(spec, r!.token, "direction", "Higher")).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_ARTHASENSE_LOCAL_FIXTURES", "1");
    api.mockClear();
    expect(await startRound(spec, [])).toBeNull();
    expect(api).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
  }
});
