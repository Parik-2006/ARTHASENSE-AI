import { it, expect, vi } from "vitest";
import { channel, device, validate } from "./inference";
import type { Evidence } from "./evidence";
const p = { code: "gdp", value: 1, metric: "annual", proof: { releaseKey: "public" } } as Evidence;
it.each(["[0,0]", "99%", "[1,2] guaranteed", "कोई", "", "a".repeat(100)])("rejects unsupported output %s", (x) =>
  expect(validate(x, p)).toBeNull(),
);
it.each([
  { cost: "paid" },
  { cost: "unknown" },
  { scope: "private" },
  { route: "external" },
  { enabled: false },
  { model: "unknown" },
] as const)("blocks %s before invocation", async (patch) => {
  const model = { availability: vi.fn(), create: vi.fn() };
  expect(await channel()(p, new AbortController().signal, model, { ...device, ...patch })).toBeNull();
  expect(model.availability).not.toHaveBeenCalled();
});
it("blocks downloads and rate-limits failures", async () => {
  const model = { availability: vi.fn().mockResolvedValue("downloadable"), create: vi.fn() };
  const run = channel();
  for (let i = 0; i < 2; i++) expect(await run(p, new AbortController().signal, model)).toBeNull();
  expect(model.availability).toHaveBeenCalledTimes(1);
  expect(model.create).not.toHaveBeenCalled();
});
it("composes approved clauses only and caps usage", async () => {
  const session = { prompt: vi.fn().mockResolvedValue("[0,1]"), destroy: vi.fn() };
  const model = { availability: async () => "available", create: async () => session };
  const run = channel();
  for (let i = 0; i < 6; i++) expect(!!(await run(p, new AbortController().signal, model))).toBe(i < 5);
  expect(session.destroy).toHaveBeenCalledTimes(5);
});
it("bounds concurrent work and permits cancellation", async () => {
  const c = new AbortController(),
    run = channel(),
    model = { availability: () => new Promise<string>(() => {}), create: vi.fn() };
  const task = run(p, c.signal, model);
  expect(await run(p, c.signal, model)).toBeNull();
  c.abort();
  expect(await task).toBeNull();
});
