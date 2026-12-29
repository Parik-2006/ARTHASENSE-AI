import { expect, it } from "vitest";
import { timeline, assumptions, example } from "./future";
it("reads the private prompt and preserves the assumptions", () => {
  const a = assumptions("My salary is ₹50,000. I got a 5% increment but inflation is 6%. Am I earning more?");
  expect(a.parsed).toEqual(["income", "raise", "prices"]);
  expect(timeline(a.values)?.[1].real).toBeCloseTo(52500 / 1.06);
  expect(assumptions("My salary is ₹53,781 and my expenses are ₹31,947.").values).toMatchObject({
    income: "53781",
    expenses: "31947",
  });
});
it.each(["", "-1", "1e8", "NaN", "Infinity", "1000000001"])("rejects invalid amounts %s", (income) =>
  expect(timeline({ ...example, income })).toBeNull(),
);
it.each([0, 1, 3, 5, 10, 15, 20].flatMap((n) => [-5, 0, 6].flatMap((i) => [0, 5, 8].map((g) => ({ n, i, g })))))(
  "checks $n years at inflation $i and growth $g",
  ({ n, i, g }) => {
    const row = timeline({ ...example, raise: String(g), prices: String(i), rent: "10000", extra: "500" })![n];
    let salary = 50000,
      deflator = 1,
      rent = 10000;
    for (let j = 0; j < n; j++) {
      salary *= 1 + g / 100;
      deflator *= 1 + i / 100;
      rent *= 1.06;
    }
    expect(row.real).toBeCloseTo(salary / deflator);
    expect(row.surplus).toBeCloseTo(salary - rent - 20500 * deflator);
    expect(row.change).toBeCloseTo(row.surplus - 20000);
  },
);
