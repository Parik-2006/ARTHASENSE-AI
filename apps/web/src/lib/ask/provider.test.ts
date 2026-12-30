import { it, expect } from "vitest";
import { localProvider } from "./provider";
it("fails closed without attempting transport", () => {
  let calls = 0;
  expect(
    localProvider(() => {
      calls++;
      throw Error();
    }, "unavailable").answer(null),
  ).toBe("unavailable");
  expect(calls).toBe(1);
});
