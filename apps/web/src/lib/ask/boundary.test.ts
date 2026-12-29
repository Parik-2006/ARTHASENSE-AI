import { it, expect } from "vitest";
import { engine } from "./answer";
it("keeps the free-form input out of public replies and plans", () => {
  const query = "My salary is ₹51739";
  const reply = engine.answer({ query, data: [], ctx: { code: "gdp" } });
  expect(reply.plan.intent).toBe("private");
  expect(JSON.stringify(reply)).not.toContain("51739");
  expect(reply.plan.code).toBeUndefined();
});
it("never invents an observation when public data are missing", () => {
  expect(engine.answer({ query: "Latest CPI", data: [], ctx: {} }).points).toEqual([]);
});
