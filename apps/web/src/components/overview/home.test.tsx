// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Buy, purchasing } from "../intelligence/buy";
import { Pillars } from "./pillars";
import { Pulse } from "./pulse";

import {
  compareRate,
  describeChange,
  explanation,
  iso,
  observation,
  points,
  trend,
  type Series,
} from "./pulse-data";
import { preview } from "./preview-data";
import type { LatestForecast, Comparison } from "@/lib/forecasting";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
afterEach(cleanup);
const n = 2024 * 12;
const series: Series = {
  key: "cpi",
  base: "2024",
  calculated: false,
  failed: false,
  digits: 2,
  source: "test",
  rows: Array.from({ length: 18 }, (_, i) => ({
    n: n + i,
    level: 100 + i,
    rate: 3 + i,
  })),
};
const gdp: Series = {
  ...series,
  key: "gdp",
  rows: series.rows.filter((_, i) => i % 3 === 0),
};
const wholesale: Series = {
  ...series,
  key: "wpi",
  calculated: true,
  rows: series.rows.slice(5),
};
it("switches from quarterly history to genuine overlapping months", () => {
  render(<Pulse series={[gdp, series, wholesale]} />);
  expect(screen.getByText("GDP").getAttribute("aria-pressed")).toBe("true");
  expect(screen.queryByText("3Y")).toBeNull();
  fireEvent.click(screen.getByText("CPI"));
  fireEvent.click(screen.getByText("1Y"));
  expect(
    screen.getByLabelText("Inspect historical observation").getAttribute("max"),
  ).toBe("11");
  fireEvent.change(screen.getByLabelText("Compare monthly rates"), {
    target: { value: "wpi" },
  });
  expect(
    screen.getByLabelText("Inspect historical observation").getAttribute("max"),
  ).toBe("12");
  expect(screen.getByText(/dashed WPI/)).toBeTruthy();
});
it("joins adjacent GDP quarters in the pillar sparkline", () => {
  const { container } = render(<Pillars series={[gdp]} />);
  expect(
    container.querySelector(".mini path")?.getAttribute("d")?.split("L"),
  ).toHaveLength(gdp.rows.length);
});
it("pins history and restores latest", () => {
  render(<Pulse series={[series]} />);
  const slider = screen.getByLabelText("Inspect historical observation");
  fireEvent.change(slider, { target: { value: "0" } });
  expect(slider.getAttribute("aria-valuetext")).toContain("Jan 2024");
  fireEvent.click(screen.getByText("Latest ↗"));
  expect(slider.getAttribute("aria-valuetext")).toContain("Jun 2025");
});
it("keeps current levels distinct from rates", () => {
  expect(points(series, true)[0].v).toBe(100);
  expect(points(series, false)[0].v).toBe(3);
  expect(points(series, true, wholesale)).toEqual([]);
  expect(points(gdp, false, series)).toEqual([]);
  expect(points(series, false, { ...wholesale, rows: [] })).toEqual([]);
});
it("does not bridge missing observations", () => {
  const data = [{ n: 1 }, { n: 2 }, { n: 4 }];
  expect(
    trend(
      data,
      1,
      (x) => x,
      (p) => p.n,
    ),
  ).toBe("M1,1 L2,2 M4,4");
  expect(
    compareRate({ ...series, rows: series.rows.slice(1) }, n + 1),
  ).toBeNull();
});
it.each([
  [4, "rose"],
  [2, "fell"],
  [3, "held steady"],
])("describes a rate of %s", (rate, word) => {
  const s = { ...series, rows: [series.rows[0], { ...series.rows[1], rate }] };
  expect(observation(s, n + 1)).toContain(word);
  expect(compareRate(s, n + 1)?.change).toBe(rate - 3);
});
it("compares fiscal quarters three months apart", () =>
  expect(compareRate(gdp, n + 3)?.change).toBe(3));
it("handles unavailable observations", () => {
  render(<Pulse series={[{ ...series, rows: [] }]} />);
  expect(screen.getByText(/No compatible observations/)).toBeTruthy();
});
it.each([
  [0, 5, 100000],
  [-5, 1, 100000 / 0.95],
  [5, 0, 100000],
  [5, 5, 78352.62],
])("computes rate %s for %s years", (rate, years, value) => {
  const v = purchasing(100000, rate, years)!;
  expect(v.equivalent).toBeCloseTo(value, 2);
  expect(v.cost * v.equivalent).toBeCloseTo(1e10, 2);
});
it.each([
  [0, 5, 1],
  [NaN, 5, 2],
  [100, -100, 3],
  [100, 51, 4],
  [100, 0, 11],
  [100, 0, 1.5],
  [1e15, 3, 1],
])("rejects invalid inputs %s %s %s", (a, r, t) =>
  expect(purchasing(a, r, t)).toBeNull(),
);
it("clears an invalid assumption and resets", () => {
  render(<Buy />);
  fireEvent.change(screen.getByLabelText("Starting amount (₹)"), {
    target: { value: "" },
  });
  expect(screen.getByRole("alert")).toBeTruthy();
  fireEvent.click(screen.getByText("Reset example"));
  expect(
    screen.getByRole("status").textContent?.includes("78,352.62"),
  ).toBeTruthy();
});
const stored = {
  run: {
    id: 5,
    model: "drift",
    kind: "forecast",
    status: "completed",
    indicator: "gdp",
    training_cutoff: iso(n),
    horizon: 1,
    dataset_fingerprint: "a",
    evaluation_runs: { 1: 7 },
  },
  items: [
    {
      origin_date: iso(n),
      target_date: iso(n + 3),
      step: 1,
      forecast: 110,
      lower_80: 102,
      upper_80: 119,
    },
  ],
} as unknown as LatestForecast;
const comparison = {
  indicator: "gdp",
  horizon: 1,
  groups: [
    {
      indicator: "gdp",
      horizon: 1,
      n_origins: 8,
      rankable: true,
      dataset_fingerprint: "a",
      models: [
        { run_id: 7, model: "drift", n_origins: 8, metrics: { mae: 2 } },
      ],
    },
  ],
} as unknown as Comparison;
it("refuses to rank GDP, preserves intervals and retains the matched test ID", () => {
  const f = preview("gdp", stored, comparison)!;
  expect(f.evidence?.rankable).toBe(false);
  expect(f.rows[0].band).toEqual([102, 119]);
  expect(f.evidence?.run).toBe(7);
});
it("excludes mismatched evaluations and wrong forecast periods", () => {
  const mismatch = {
    ...comparison,
    groups: [{ ...comparison.groups[0], dataset_fingerprint: "b" }],
  };
  expect(preview("gdp", stored, mismatch)?.evidence).toBeNull();
  expect(preview("gdp", stored, null)?.evidence).toBeNull();
  expect(
    preview(
      "gdp",
      { ...stored, items: [{ ...stored.items[0], target_date: iso(n + 1) }] },
      comparison,
    ),
  ).toBeNull();
  expect(preview("gdp", { ...stored, run: null }, comparison)).toBeNull();
});
it("withholds an inverted interval", () => {
  expect(
    preview(
      "gdp",
      { ...stored, items: [{ ...stored.items[0], lower_80: 112 }] },
      null,
    )?.rows[0].band,
  ).toBeNull();
});

it("changes the chart definition, period, source and destination with each switch", () => {
  const iip: Series = { ...series, key: "iip" };
  const { container } = render(
    <Pulse series={[gdp, series, wholesale, iip]} />,
  );
  const definitions = [
    ["gdp", "economy is growing", "constant prices"],
    ["cpi", "everyday consumers", "basket of consumer goods"],
    ["wpi", "wholesale markets", "Wholesale prices relative"],
    ["iip", "industrial production is changing", "Industrial output relative"],
  ] as const;
  for (const [key, rate, level] of definitions) {
    fireEvent.click(screen.getByText(key.toUpperCase()));
    expect(container.querySelector(".pulse-meaning")?.textContent).toContain(
      rate,
    );
    expect(
      container.querySelector(".chart-links a")?.getAttribute("href"),
    ).toBe("/indicators/" + key);
    expect(
      container
        .querySelector(".chart-links a:last-child")
        ?.getAttribute("href"),
    ).toContain("indicator=" + key);
    fireEvent.change(screen.getByLabelText("Pulse measure"), {
      target: { value: "level" },
    });
    expect(container.querySelector(".pulse-meaning")?.textContent).toContain(
      level,
    );
    expect(explanation(key, true)).not.toBe(explanation(key, false));
    expect(
      container.querySelector(".pulse-line strong")?.textContent,
    ).not.toContain("%");
  }
});
it.each([
  ["cpi", 2, 4, "Inflation increased."],
  ["cpi", 5, 4, "Inflation eased."],
  ["wpi", 1, -2, "Wholesale prices fell compared with a year ago."],
  ["cpi", -1, 0, "Consumer prices were unchanged from a year ago."],
  ["gdp", 1, -1, "India’s economy contracted."],
  ["gdp", -2, -1, "The contraction eased."],
  ["gdp", -1, -2, "The contraction deepened."],
  ["iip", 4, 1, "Industrial growth slowed."],
  ["iip", -1, 1, "Industrial production returned to growth."],
  ["wpi", 3, 3, "Wholesale inflation held steady."],
] as const)(
  "describes %s moving from %s to %s",
  (key, previous, now, description) => {
    expect(
      describeChange(key, {
        previous,
        now,
        change: now - previous,
        prior: "previous",
      }),
    ).toBe(description);
  },
);
it("makes no comparison across a missing prior reading", () => {
  expect(describeChange("iip", null)).toBeNull();
});
it("keeps all four questions in order with their original destinations", () => {
  const { container } = render(<Pulse series={[series]} />);
  expect(
    [...container.querySelectorAll(".questions a")].map((a) => [
      a.textContent,
      a.getAttribute("href"),
    ]),
  ).toEqual([
    ["Is my salary keeping up?", "/scenarios"],
    ["What could ₹1,000 buy?", "/indicators/cpi"],
    ["Can I beat the AI?", "/forecasting/challenge"],
    ["What’s new today?", "#today"],
  ]);
});
it("keeps evidence for the featured and supporting readings", () => {
  const { container } = render(
    <Pillars series={[gdp, series, wholesale, { ...series, key: "iip" }]} />,
  );
  expect(screen.getByText("How is India doing?")).toBeTruthy();
  expect(screen.getByText("What changed?")).toBeTruthy();
  expect(container.querySelectorAll("#insights details")).toHaveLength(4);
  expect(container.querySelector("#insights")?.textContent).toContain(
    "percentage points",
  );
});
