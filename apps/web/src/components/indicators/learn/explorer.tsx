"use client";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { type Story, type Row, fmt, level } from "./economics";
import { History } from "./history";
import { iso, period } from "@/components/overview/pulse-data";
import { monthNumber } from "@/lib/indicator";
import { type Obs, nasJson, nasQuarterly } from "@/components/research/math";
import {
  Landscape,
  ViewCredits,
  type View,
} from "@/components/intelligence/story/landscape";
import assets from "./assets.json";
import { growth, contribution, fiscal, compare } from "./metrics";

type Entry = {
  n: number;
  name: string;
  group: string;
  value: number;
  rate: number | null;
  weight: number | null;
  priorLevel?: number;
  priorTotal?: number;
  priorSource?: string;
  totalSource?: string;
  url: string;
  photo: string;
  code: string;
};
type RecordRow = Obs & { revised: boolean };
export type Dataset = {
  rows: Entry[];
  records: RecordRow[];
  consumer: RecordRow[];
};
type Props = { story: Story; dataset: Dataset };
const identity = {
  cpi: [
    "The changing cost of living",
    "Is life getting more expensive?",
    "market",
    "What’s becoming more expensive?",
  ],
  wpi: [
    "Behind the price tag",
    "Are wholesale prices rising?",
    "port",
    "Which wholesale prices changed most?",
  ],
  iip: [
    "India’s industrial engine",
    "Is India producing more?",
    "plant",
    "Which industries are growing?",
  ],
  gdp: [
    "Inside India’s growth",
    "How fast is India growing?",
    "city",
    "Which sectors are driving India’s growth?",
  ],
} as const;
const pp = (v: number) => fmt(v, " pp");
const money = (v: number) =>
  "₹" + v.toLocaleString("en-IN", { maximumFractionDigits: 2 }) + " crore";
const label = (n: number, annual = false) =>
  annual
    ? "FY " +
      Math.floor(n / 12) +
      "–" +
      String(Math.floor(n / 12) + 1).slice(-2)
    : period("gdp", n);
function Evidence({ rows, children }: { rows: Entry[]; children?: ReactNode }) {
  const w = rows[0]?.url.includes("eaindustry");
  return (
    <details className="labSource">
      <summary>
        {rows[0] &&
          (rows[0].url.includes("/nas/")
            ? label(rows[0].n)
            : period("cpi", rows[0].n))}{" "}
        · Source · {w ? "Office of the Economic Adviser" : "MoSPI"} · readings
        &amp; method
      </summary>
      <p>
        {w
          ? "Commodity WPI · 2022–23"
          : "Official tables · " +
            (rows[0]?.url.includes("/cpi/")
              ? "CPI 2024"
              : rows[0]?.url.includes("/nas/")
                ? "National Accounts 2022–23, constant prices"
                : "IIP 2022–23")}
        . Monthly and quarterly archive through November and July–September 2026
        respectively. Publication and revision dates unavailable in these
        extracts.
      </p>
      {rows[0]?.group === "Divisions" && (
        <p>
          <a href="https://mospi.gov.in/uploads/latestreleasesfiles/1797245162241-Press%20Release%20of%20CPI%20for%20November%202026.pdf#page=6">
            MoSPI CPI division weights · 14 December 2026 ↗
          </a>
          . Approximate contribution in percentage points = division weight in
          percent × annual index difference ÷ previous national index. Published
          inputs are rounded.
        </p>
      )}
      {rows[0]?.group === "Sectoral" && (
        <a href="https://www.mospi.gov.in/uploads/latestreleasesfiles/1798454637736-Press%20Release%20IIP%202022-23%20Nov%202026.pdf">
          MoSPI IIP sector weights · November 2026 ↗
        </a>
      )}
      {children}
      {rows.map((r, i) => (
        <p key={i}>
          <a href={r.url} target="_blank" rel="noreferrer">
            {r.name} ↗
          </a>{" "}
          · {r.group} ·{" "}
          {r.url.includes("/nas/")
            ? label(r.n) + " · " + money(r.value)
            : period("cpi", r.n) + " · " + r.value + " points"}{" "}
          {r.rate != null && " · " + fmt(r.rate)}{" "}
          {r.weight != null && " · Weight " + r.weight + "% " + r.code}
          {r.priorLevel != null && (
            <>
              {" "}
              · <a href={r.priorSource}>Year earlier {r.priorLevel}</a> ·{" "}
              <a href={r.totalSource}>All India {r.priorTotal}</a>
            </>
          )}
        </p>
      ))}
    </details>
  );
}
function useChoice() {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const clear = () => clearTimeout(timer.current);
  useEffect(() => () => clear(), []);

  const [saved, set] = useState(""),
    [temp, preview] = useState("");
  return {
    key: temp || saved,
    select: (s: string) => {
      clear();
      preview("");
      set(s);
    },
    area: {
      onPointerLeave: () => {
        clear();
        preview("");
      },
      onBlur: () => {
        clear();
        preview("");
      },
    },
    bind: (key: string) => ({
      onPointerUp: (e: React.PointerEvent) => {
        if (e.pointerType === "touch") {
          clear();
          preview("");
          set(key);
        }
      },
      onPointerEnter: (e: React.PointerEvent) => {
        if (e.pointerType === "mouse") {
          clear();
          timer.current = setTimeout(() => preview(key), 70);
        }
      },
      onFocus: (e: React.FocusEvent) => {
        if (e.currentTarget.matches(":focus-visible")) preview(key);
      },
      onClick: () => {
        clear();
        preview("");
        set(key);
      },
    }),
  };
}
function Scene({
  name,
  title,
  copy,
  children,
  num = 2,
}: {
  name: string;
  title: string;
  copy: string;
  children: ReactNode;
  num?: number;
}) {
  return (
    <section className="labScene">
      <Landscape name={name as View} />
      <div className="labLead">
        <b>
          0{num} / 03 · {num === 2 ? "Investigate" : "Discover"}
        </b>
        <h2>{title}</h2>
        <p>{copy}</p>
      </div>
      <div className="labPanel">{children}</div>
    </section>
  );
}
function Dates({
  id,
  dates,
  n,
  set,
}: {
  id: Story["id"];
  dates: number[];
  n: number;
  set: (n: number) => void;
}) {
  return (
    <select
      aria-label="Observation period"
      value={n}
      onChange={(e) => set(+e.target.value)}
    >
      {dates.map((v) => (
        <option value={v} key={v}>
          {period(id, v)}
        </option>
      ))}
    </select>
  );
}
function Explore({ story, dataset, release }: Props & { release: ReactNode }) {
  const { id } = story,
    [title, question, photo] = identity[id];
  const [nominal, prices] = useState(false),
    [annual, years] = useState(false),
    [selected, pick] = useState(story.rows.at(-1)!.n);
  const nominalRows = dataset.rows
    .filter((r) => r.group === "Nominal")
    .sort((a, b) => a.n - b.n);
  const raw: Row[] = nominal
    ? nominalRows.map((r) => ({
        n: r.n,
        level: r.value,
        calculated: true,
        rate: growth(r.value, nominalRows.find((t) => t.n === r.n - 12)?.value),
      }))
    : story.rows;
  const earlier: Row[] =
    id === "wpi" || id === "iip"
      ? dataset.records.flatMap((r) => {
          const n = monthNumber(r.period);
          if (n >= story.rows[0].n || r.base !== story.base) return [];
          const before = dataset.records.find(
            (t) =>
              t.period === iso(n - 12) &&
              t.base === r.base &&
              t.unit === r.unit,
          );
          return [
            {
              n,
              level: r.value,
              rate: growth(r.value, before?.value),
              calculated: true,
              status: r.kind,
              back: true,
            },
          ];
        })
      : (story.back ?? []);
  const rows = annual
    ? fiscal(raw)
    : id === "gdp"
      ? raw
      : raw.map((row) => {
          if (row.rate != null || !row.level) return row;
          const current = dataset.records.find(
            (r) =>
              r.period === iso(row.n) &&
              r.base === story.base &&
              r.value === row.level,
          );
          const previous = dataset.records.find(
            (r) =>
              r.period === iso(row.n - 12) &&
              r.base === story.base &&
              r.unit === current?.unit,
          );
          return previous
            ? {
                ...row,
                rate: growth(row.level, previous.value),
                calculated: true,
              }
            : row;
        });
  function info(active: Row, levels: boolean) {
    const n = active.n,
      prev =
        rows.find((r) => r.n === n - (annual ? 12 : id === "gdp" ? 3 : 1)) ??
        earlier.find((r) => r.n === n - 1);
    const delta =
      prev?.rate != null && active.rate != null
        ? active.rate - prev.rate
        : null;
    const dates = annual ? [0, 3, 6, 9] : [0];
    const refs = dataset.records.filter((r) =>
      dates.some((i) =>
        [n + i, n + i - 12, prev?.n].includes(monthNumber(r.period)),
      ),
    );
    const tag =
      id === "gdp"
        ? nominal
          ? "Nominal GDP"
          : "Real GDP"
        : id === "iip"
          ? "Industrial production"
          : id === "cpi"
            ? "Consumer prices"
            : "Wholesale prices";
    return (
      <div className="labLead">
        <b>01 / 03 · Explore</b>
        <h2>{question}</h2>
        <div className="labValue" key={n} aria-live="polite">
          {levels ? level(id, active.level) : fmt(active.rate)}
        </div>
        <b>
          {tag} · {id === "gdp" ? label(n, annual) : period(id, n)}
        </b>
        <p>
          {active.rate == null
            ? "Annual comparison unavailable."
            : tag +
              " " +
              (active.rate === 0
                ? "held steady"
                : (active.rate > 0 ? "rose " : "fell ") +
                  fmt(Math.abs(active.rate))) +
              " from a year earlier."}
        </p>
        {delta != null && (
          <p>
            {active.rate != null &&
              active.rate > 0 &&
              delta !== 0 &&
              (delta > 0 ? "Faster rise. " : "Slower rise. ")}
            {id === "gdp" ? label(prev!.n, annual) : period(id, prev!.n)}{" "}
            {fmt(prev!.rate)} · {delta > 0 ? "↑" : delta < 0 ? "↓" : "→"}{" "}
            {pp(Math.abs(delta))}
          </p>
        )}
        {id === "cpi" && active.level != null && prev?.level != null && (
          <small>
            Month on month {fmt(growth(active.level, prev.level))} · Index{" "}
            {active.level}
          </small>
        )}
        <details>
          <summary>
            {annual || (!levels && active.calculated)
              ? "Calculated"
              : "Official"}{" "}
            · {id === "wpi" ? "OEA via MoSPI" : "MoSPI"} · source
          </summary>
          <p>
            Base {story.base} · {level(id, active.level)}. Annual change =
            (current ÷ year-earlier level − 1) × 100. Published rates can use
            unrounded inputs.{" "}
            {id === "cpi" &&
              "Monthly change compares the index with the previous month on the same base."}
          </p>
          {nominal
            ? nominalRows
                .filter((r) =>
                  dates.some((i) => [n + i, n + i - 12].includes(r.n)),
                )
                .map((r) => (
                  <p key={r.n}>
                    <a href={r.url}>{label(r.n)} ↗</a> · {money(r.value)} at
                    current prices. Release date unavailable.
                  </p>
                ))
            : refs.map((r) => (
                <p key={r.period}>
                  <a href={r.source === nasQuarterly ? nasJson : r.source}>
                    {r.period} ↗
                  </a>{" "}
                  · {r.value} {r.unit} ·{" "}
                  {r.revised ? "Revised" : r.classification || r.kind} ·
                  Published {r.published?.slice(0, 10) ?? "date unavailable"} ·
                  Retrieved {r.retrieved?.slice(0, 10)}
                </p>
              ))}
          {annual && (
            <p>
              Each financial year sums four reported quarters from April through
              March.
            </p>
          )}
          {n === story.rows.at(-1)?.n && !nominal && !annual && release}
        </details>
      </div>
    );
  }
  return (
    <>
      <h1>{title}</h1>
      <section className="labScene labHero">
        <Landscape name={photo} hero />
        <History
          key={String(annual) + nominal}
          story={{ ...story, rows, back: earlier }}
          selected={selected}
          onPick={pick}
          annual={annual}
          nominal={nominal}
          render={info}
        />
        {id === "gdp" && (
          <div className="basis">
            <div className="tools">
              {["Real", "Nominal"].map((s, j) => (
                <button
                  key={s}
                  aria-pressed={nominal === !!j}
                  onClick={() => prices(!!j)}
                >
                  {s}
                </button>
              ))}
              {["Quarterly", "Financial years"].map((s, j) => (
                <button
                  key={s}
                  aria-pressed={annual === !!j}
                  onClick={() => years(!!j)}
                >
                  {s}
                </button>
              ))}
            </div>
            <small>
              Real GDP adjusts for inflation. Nominal GDP includes changes in
              prices and production.
            </small>
          </div>
        )}
      </section>
    </>
  );
}
function Ranking({ story, dataset, use = false }: Props & { use?: boolean }) {
  const { id } = story,
    g = id === "gdp",
    w = id === "wpi",
    i = id === "iip";
  const [group, change] = useState(
    g
      ? "GVA"
      : w
        ? "All groups"
        : i
          ? use
            ? "Use-based category"
            : "Sectoral"
          : "Divisions",
  );
  const [search, find] = useState(""),
    [against, compareWith] = useState("");
  const [sort, order] = useState(g ? 2 : 0),
    pick = useChoice();
  const entries = dataset.rows.filter(
    (r) => group === "All groups" || r.group === group,
  );
  const dates = [...new Set(entries.map((r) => r.n))]
    .sort((a, b) => b - a)
    .filter((n) => !g || entries.some((r) => r.n === n - 12));
  const [date, set] = useState(dates[0]),
    n = dates.includes(date) ? date : dates[0];
  const total = entries.find(
    (r) => r.name.startsWith("Total Gross") && r.n === n - 12,
  );
  const general = story.rows.find((r) => r.n === n)?.rate;
  const matches = entries
    .filter((r) => r.n === n && !r.name.startsWith("Total Gross"))
    .map((r) => {
      const prior = entries.find(
        (t) =>
          t.n === n - (g ? 12 : 1) && t.name === r.name && t.code === r.code,
      );
      const rate = g ? growth(r.value, prior?.value) : r.rate;
      const delta =
        rate != null && prior?.rate != null ? rate - prior.rate : null;
      const part =
        r.priorTotal && r.priorLevel != null && r.weight != null
          ? ((r.value - r.priorLevel) * r.weight) / r.priorTotal
          : total && prior
            ? contribution(r.value, prior.value, total.value)
            : null;
      return {
        r,
        prior,
        rate,
        delta,
        part,
        key: r.code + r.name,
        score:
          sort === 4
            ? r.weight
            : sort === 2
              ? part
              : sort === 3
                ? delta == null
                  ? null
                  : Math.abs(delta)
                : rate == null
                  ? null
                  : sort === 1
                    ? -rate
                    : rate,
      };
    })
    .sort((a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity));
  const filtered = matches.filter((t) =>
    t.r.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const list = filtered.length ? filtered : matches;
  const [page, turn] = useState(0);
  const offset = page * 6 < list.length ? page * 6 : 0;
  const visible = list.slice(offset, offset + 6);
  const current = visible.find((t) => t.key === pick.key) ?? visible[0];
  if (!current) return <p>Comparable component data unavailable.</p>;
  const { r, prior, rate, part, delta } = current;
  const ranked = list
    .filter((t) => t.rate != null)
    .sort((a, b) => b.rate! - a.rate!);
  const diff = general != null && rate != null ? rate - general : null;
  const options = w
    ? ["All groups", ...new Set(dataset.rows.map((r) => r.group))]
    : [
        "Sectoral",
        "Manufacturing",
        "Mining & Quarrying",
        "Electricity & Gas Supply",
        "Water Supply, Sewerage & Waste Management",
      ].filter((v) => dataset.rows.some((x) => x.group === v));
  const history = entries
    .filter((t) => t.name === r.name && t.code === r.code && t.n <= n)
    .sort((a, b) => a.n - b.n)
    .slice(-12);
  const benchmark = matches.find((x) => x.key === against && x !== current);
  const gva = entries.find(
    (t) => t.n === n && t.name.startsWith("Total Gross"),
  );
  const useText: Record<string, string> = {
    "Primary Goods":
      "Raw materials such as coal enter production or supply energy.",
    "Capital Goods":
      "Businesses use machines and equipment to make other goods.",
    "Intermediate Goods":
      "Parts and materials go into products that need more work.",
    "Infrastructure/ Construction Goods":
      "Materials such as cement help build homes, bridges and roads.",
    "Consumer Durables":
      "Households use appliances and vehicles for several years.",
    "Consumer Non-durables": "Food and everyday supplies are used up quickly.",
  };
  const headline = use
    ? "From factory floors to everyday life"
    : identity[id][3];
  return (
    <Scene
      name={r.photo}
      title={headline}
      num={use ? 3 : 2}
      copy={
        use
          ? (useText[r.name] ??
            "Explore what industry produces. Output alone cannot establish changes in demand or sales.")
          : g
            ? "A large industry can add more to growth than a smaller one expanding faster."
            : w
              ? "Price changes for " +
                new Set(dataset.rows.map((x) => x.code)).size +
                " selected series. Rankings cover this selection only. A fast rise alone cannot establish the largest impact."
              : i
                ? "Compare output across industries, then look inside a sector."
                : "Choose an expense to see how its annual price change compares with the national basket."
      }
    >
      <div className="tools">
        <Dates id={id} dates={dates} n={n} set={set} />
        {(w || (i && !use)) && (
          <select
            aria-label="Group"
            value={group}
            onChange={(e) => {
              change(e.target.value);
              find("");
              compareWith("");
              order(0);
              turn(0);
            }}
          >
            {options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        )}
        <select
          aria-label="Rank by"
          value={sort}
          onChange={(e) => {
            order(+e.target.value);
            turn(0);
          }}
        >
          <option value={0}>
            {w
              ? "Rising fastest"
              : id === "cpi"
                ? "Highest inflation"
                : "Fastest growth"}
          </option>
          <option value={1}>
            {w
              ? "Falling fastest"
              : id === "cpi"
                ? "Lowest inflation"
                : "Biggest decline"}
          </option>
          {(g || id === "cpi") && (
            <option value={2}>Largest contribution</option>
          )}
          {i && group === "Sectoral" && (
            <option value={4}>Highest weight</option>
          )}
          {!g && <option value={3}>Largest rate change</option>}
        </select>
        {w && (
          <input
            type="search"
            aria-label="Search commodities"
            placeholder="Search commodities"
            value={search}
            onChange={(e) => {
              find(e.target.value);
              turn(0);
            }}
          />
        )}
        {w && !filtered.length && (
          <small>No matching commodity. Showing this group.</small>
        )}
        {i && !use && (
          <select
            aria-label="Compare industry"
            value={against}
            onChange={(e) => compareWith(e.target.value)}
          >
            <option value="">Compare with…</option>
            {matches.map((t) => (
              <option key={t.key} value={t.key}>
                {t.r.name}
              </option>
            ))}
          </select>
        )}
      </div>
      <div
        className={"labTiles" + (id === "cpi" ? " bars" : "")}
        {...pick.area}
      >
        {visible.map((t) => (
          <button
            key={t.key}
            {...pick.bind(t.key)}
            aria-pressed={current.key === t.key}
            title={t.r.name}
          >
            {w && visible.find((o) => o.r.photo === t.r.photo) !== t ? (
              <div className="tile tileTrend">
                <Trend
                  lines={[
                    entries
                      .filter((o) => o.code === t.r.code && o.n <= n)
                      .sort((a, b) => a.n - b.n)
                      .slice(-12)
                      .map((o) => o.value),
                  ]}
                  title={
                    t.r.name + " · recent index levels through " + period(id, n)
                  }
                />
                <small>Index trend</small>
              </div>
            ) : (
              <Landscape name={t.r.photo as View} kind="tile" />
            )}
            <span>{t.r.name}</span>
            {id === "cpi" && (
              <i
                style={{
                  width:
                    (Math.abs((sort === 2 ? t.part : t.rate) ?? 0) * 100) /
                      Math.max(
                        0.001,
                        ...list.map((x) =>
                          Math.abs((sort === 2 ? x.part : x.rate) ?? 0),
                        ),
                      ) +
                    "%",
                }}
              />
            )}
            <b>
              {sort === 4
                ? t.r.weight + "%"
                : sort === 2 && t.part != null
                  ? pp(t.part)
                  : fmt(t.rate)}
            </b>
          </button>
        ))}
      </div>
      {list.length > 6 && (
        <div className="tools">
          <button
            disabled={!offset}
            onClick={() => {
              pick.select("");
              turn(offset / 6 - 1);
            }}
          >
            ‹ Previous
          </button>
          {offset + 1}–{offset + visible.length} of {list.length}
          <button
            disabled={offset + 6 >= list.length}
            onClick={() => {
              pick.select("");
              turn(offset / 6 + 1);
            }}
          >
            Next ›
          </button>
        </div>
      )}
      <div className="labResult" role="status" key={current.key + n}>
        <b>
          {w && "Rank " + (list.indexOf(current) + 1) + " · "}
          {r.name} · {fmt(rate)} annual {g || i ? "growth" : "inflation"}
        </b>
        {id === "cpi" && part != null && (
          <p>
            Weight {r.weight}% · Estimated contribution {pp(part)} to national
            inflation.
          </p>
        )}
        {(i || w) && (
          <Trend
            lines={[history.map((t) => t.value)]}
            title={
              r.name +
              " · index points · " +
              period(id, history[0].n) +
              " to " +
              period(id, n)
            }
          />
        )}
        {benchmark && rate != null && benchmark.rate != null && (
          <small>
            {" "}
            vs {benchmark.r.name} {fmt(benchmark.rate)} ·{" "}
            {pp(rate - benchmark.rate)}
          </small>
        )}
        {i && (
          <small>
            Rank {list.indexOf(current) + 1} of {list.length}
            {r.weight != null && " · Weight " + r.weight + "%"}
          </small>
        )}
        {g && prior && part != null ? (
          <p>
            {gva && fmt((100 * r.value) / gva.value)} of GVA ·{" "}
            {money(prior.value)} → {money(r.value)} · Change{" "}
            {money(r.value - prior.value)}. This sector contributed {pp(part)}{" "}
            to real GVA growth. GDP also includes product taxes less subsidies.
          </p>
        ) : (
          <>
            <p>
              Index {r.value} · Previous annual rate {fmt(prior?.rate)}{" "}
              {delta != null && " · " + pp(delta) + " change"}
            </p>
            {w ? (
              <p>
                {r.group} · Weight {r.weight}%{" "}
                {prior &&
                  " · " + fmt(growth(r.value, prior.value)) + " month on month"}
              </p>
            ) : (
              diff != null && (
                <p>
                  {pp(Math.abs(diff))}{" "}
                  {diff === 0
                    ? "difference from"
                    : diff > 0
                      ? "above"
                      : "below"}{" "}
                  overall {id.toUpperCase()} ({fmt(general)}).
                </p>
              )
            )}
          </>
        )}
      </div>
      {use && (
        <small>
          Highest · {ranked[0]?.r.name} {fmt(ranked[0]?.rate)} · Lowest ·{" "}
          {ranked.at(-1)?.r.name} {fmt(ranked.at(-1)?.rate)}
        </small>
      )}
      <Evidence
        rows={[
          r,
          ...matches.filter((t) => t !== current).map((t) => t.r),
          ...entries.filter(
            (x) =>
              w &&
              visible.some((t) => t.r.code === x.code) &&
              x.n < n - 1 &&
              x.n >= n - 11,
          ),
          ...history.filter((x) => i && x.n < n - 1),
          ...(gva ? [gva] : []),
          ...list.flatMap((t) => (t.prior ? [t.prior] : [])),
          ...(total ? [total] : []),
        ]}
      >
        {dataset.records
          .filter((x) => x.period === iso(n))
          .map((x) => (
            <p key={x.period}>
              <a href={x.source === nasQuarterly ? nasJson : x.source}>
                National reading ↗
              </a>{" "}
              · {x.value} {x.unit} · Base {x.base} · Retrieved{" "}
              {x.retrieved.slice(0, 10)}
            </p>
          ))}
        <p>
          {g
            ? "Contribution = annual change in sector output ÷ earlier total GVA × 100. Annual growth uses the sector’s own earlier output."
            : w
              ? "Calculated annual and monthly changes compare the index with its level 12 months and one month earlier. Weights alone do not establish a contribution ranking."
              : "Rates come from the official tables. A percentage point measures the difference between two rates."}
        </p>
        {(w || i) && (
          <p>
            Mini chart · {r.name} index points from {period(id, history[0].n)}{" "}
            through {period(id, n)}. The scale follows this selection.
          </p>
        )}
        {g && (
          <p>
            Share = sector output divided by total real GVA for the same
            quarter, expressed as a percentage.
          </p>
        )}
        {w && (
          <p>
            Year-earlier index for this selection ·{" "}
            {Number((r.value / (1 + r.rate! / 100)).toFixed(4))}
          </p>
        )}
      </Evidence>
    </Scene>
  );
}
function Geography({ rows }: { rows: Entry[] }) {
  const [group, change] = useState("Combined"),
    [other, compareTo] = useState("Maharashtra"),
    [map, setMap] = useState<Record<string, string>>({});
  const dates = [...new Set(rows.map((r) => r.n))].sort((a, b) => b - a);
  const [n, set] = useState(dates[0]),
    pick = useChoice();
  useEffect(() => {
    fetch("/images/explorer/states.json")
      .then((r) => r.json())
      .then(setMap)
      .catch(() => setMap({}));
  }, []);
  const obs = rows.filter((r) => r.group === group && r.n === n);
  const regions = obs
    .filter((r) => r.name !== "All India")
    .map((r) => r.name)
    .sort();
  const name = pick.key || "Karnataka";
  const local = (state: string, sector = group, m = n) =>
    rows.find((t) => t.name === state && t.n === m && t.group === sector);
  const india = local("All India")?.rate;
  const normalize = (s: string) =>
    s.toLowerCase().replace(/^the |^nct of /, "");
  const select = (s: string, fn: (s: string) => void, label: string) => (
    <select aria-label={label} value={s} onChange={(e) => fn(e.target.value)}>
      {regions.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
  return (
    <Scene
      num={3}
      name="fields"
      title="Is inflation different across India?"
      copy="Local prices and spending patterns vary. Compare annual inflation across states for the same month and population."
    >
      <div className="tools">
        <Dates id="cpi" n={n} dates={dates} set={set} />
        <input
          type="search"
          list="regionNames"
          aria-label="Find state or territory"
          placeholder="Find state or UT"
          onChange={(e) => {
            const value = e.target.value.toLowerCase();
            const exact = regions.find((r) => r.toLowerCase() === value);
            if (exact) {
              pick.select(exact);
              e.currentTarget.value = "";
            }
          }}
        />
        <datalist id="regionNames">
          {regions.map((r) => (
            <option key={r} value={r} />
          ))}
        </datalist>
        {["Combined", "Rural", "Urban"].map((v) => (
          <button key={v} aria-pressed={group === v} onClick={() => change(v)}>
            {v}
          </button>
        ))}
      </div>
      <div className="region">
        <div>
          <svg
            viewBox="-8 -60 500 570"
            aria-label="Inflation by state and territory"
            role="group"
            {...pick.area}
          >
            {Object.entries(map).map(([k, d]) => {
              const key = regions.find((v) => normalize(v) === normalize(k)),
                r = key ? local(key)?.rate : null;
              return (
                <path
                  key={k}
                  d={d}
                  fillRule="evenodd"
                  stroke={key === name ? "#161616" : "white"}
                  strokeWidth={key === name ? 2.5 : 0.8}
                  fill={
                    r == null || india == null
                      ? "#999"
                      : r < india - 1
                        ? "#88d6c3"
                        : r > india + 1
                          ? "#eba741"
                          : "#09766a"
                  }
                  {...(key ? pick.bind(key) : {})}
                >
                  <title>
                    {k} · {fmt(r)}
                  </title>
                </path>
              );
            })}
          </svg>
          <small>
            Light teal below national by over 1 pp · Teal within 1 pp · Amber
            above by over 1 pp · Grey unavailable
          </small>
        </div>
        <div>
          <b>All India · {fmt(india)}</b>
          {[name, other].map((s, i) => {
            const rate = local(s)?.rate;
            return (
              <div className="labResult" key={i} aria-live="polite">
                {select(
                  s,
                  i ? compareTo : pick.select,
                  i ? "Compare with" : "State",
                )}
                <strong>{fmt(rate)}</strong>
                <p>
                  {india != null && rate != null
                    ? pp(rate - india) + " vs India"
                    : "Unavailable"}{" "}
                  · Previous {fmt(local(s, group, n - 1)?.rate)}
                </p>
                <small>
                  Rural {fmt(local(s, "Rural")?.rate)} · Urban{" "}
                  {fmt(local(s, "Urban")?.rate)}
                </small>
              </div>
            );
          })}
        </div>
      </div>
      <Evidence
        rows={[
          ...obs,
          ...rows.filter(
            (t) =>
              [name, other].includes(t.name) &&
              ((t.n === n && t.group !== group) ||
                (t.n === n - 1 && t.group === group)),
          ),
        ]}
      >
        <p>
          State rate minus the national rate for the same population.{" "}
          <a href="/images/explorer/map-license.txt">
            Map attribution · COVID19India · MIT
          </a>
          . Generalised state geography for statistical comparison.
        </p>
      </Evidence>
    </Scene>
  );
}
function Demand({ rows }: { rows: Entry[] }) {
  const dates = [
    ...new Set(rows.filter((r) => r.group === "Demand").map((r) => r.n)),
  ].sort((a, b) => b - a);
  const [n, set] = useState(dates[0]),
    p = useChoice();
  const codes: Record<string, string[]> = {
    C: ["10"],
    I: ["9", "12", "13"],
    G: ["11"],
    X: ["14"],
    M: ["15"],
    GDP: ["5"],
  };
  const symbols = Object.keys(codes),
    key = p.key || "C";
  const get = (code: string, m = n) =>
    rows.find((r) => r.n === m && r.code === code);
  function sum(s: string, m = n) {
    const a = codes[s].map((c) => get(c, m));
    return a.every(Boolean) ? a.reduce((v, x) => v + x!.value, 0) : null;
  }
  const value = sum(key),
    old = sum(key, n - 12),
    total = sum("GDP", n - 12);
  const items = symbols.map((t) => sum(t));
  const residual = items.every((v) => v != null)
    ? items[5]! - items[0]! - items[1]! - items[2]! - items[3]! + items[4]!
    : null;
  const names: Record<string, string> = {
    C: "Private consumption",
    I: "Investment",
    G: "Government consumption",
    X: "Exports",
    M: "Imports",
    GDP: "Real GDP",
  };
  return (
    <Scene
      num={3}
      name={get(codes[key][0])?.photo ?? "city"}
      title="Where does India’s economic demand come from?"
      copy="Private and public spending, investment and foreign trade all enter the expenditure measure of GDP."
    >
      <Dates id="gdp" n={n} set={set} dates={dates} />
      <div {...p.area}>
        <div className="labTiles spending">
          {["C", "I", "G", "X"].map((k) => (
            <button
              key={k}
              {...p.bind(k)}
              aria-pressed={k === key || (k === "X" && key === "M")}
            >
              <Landscape
                kind="tile"
                name={(get(codes[k][0])?.photo ?? "city") as View}
              />
              {k === "X" ? "Foreign trade" : names[k]}
            </button>
          ))}
        </div>
        <div className="equation">
          {[
            "GDP",
            "=",
            "C",
            "+",
            "I",
            "+",
            "G",
            "+",
            "(",
            "X",
            "−",
            "M",
            ")",
          ].map((s, i) =>
            codes[s] ? (
              <button key={s} {...p.bind(s)} aria-pressed={s === key}>
                {s}
              </button>
            ) : (
              <span key={i}>{s}</span>
            ),
          )}
        </div>
      </div>
      <div key={key + n} role="status" className="labResult">
        <b>
          {names[key]} · {value == null ? "Unavailable" : money(value)}
        </b>
        <p>
          {key === "M"
            ? "Imports are subtracted to exclude production abroad."
            : key === "I"
              ? "Investment includes fixed assets, changes in stocks and valuables."
              : key === "C"
                ? "Private final consumption includes households and institutions serving them."
                : key === "G"
                  ? "Government consumption pays for public services."
                  : key === "X"
                    ? "Exports reflect spending abroad on domestic production."
                    : "Real GDP measures output at constant prices."}
        </p>
        {old != null && value != null && total ? (
          <small>
            Year earlier {money(old)} · Real growth {fmt(growth(value, old))}{" "}
            {key !== "GDP" &&
              " · " +
                pp((((key === "M" ? -1 : 1) * (value - old)) / total) * 100) +
                " of GDP growth"}
          </small>
        ) : (
          <small>Comparable earlier quarter unavailable.</small>
        )}
      </div>
      <Evidence
        rows={rows.filter(
          (r) =>
            r.code !== "1" &&
            r.group !== "Nominal" &&
            [n, n - 12].includes(r.n),
        )}
      >
        <p>
          Calculated contribution = change in the component ÷ previous year’s
          GDP × 100, subtracting imports. Annual growth compares each level with
          its year-earlier value.{" "}
          {residual != null &&
            "Unallocated difference between reported GDP and C + I + G + X − M = " +
              money(residual) +
              ". This calculated residual can include discrepancies and rounding."}
        </p>
      </Evidence>
    </Scene>
  );
}
function Trend({
  lines,
  title,
  active,
  choose,
}: {
  lines: number[][];
  title: string;
  active?: number;
  choose?: (i: number) => void;
}) {
  const low = Math.min(...lines.flat()),
    span = Math.max(...lines.flat()) - low || 1;
  const x = (i: number) => 2 + (296 * i) / Math.max(1, lines[0].length - 1);
  return (
    <svg
      role="img"
      className={choose ? "paired" : "spark"}
      aria-label={title}
      viewBox="0 0 300 48"
      preserveAspectRatio="none"
      onPointerMove={(e) => {
        const b = e.currentTarget.getBoundingClientRect();
        choose?.(
          Math.round(((e.clientX - b.left) / b.width) * (lines[0].length - 1)),
        );
      }}
    >
      <title>{title}</title>
      {lines.map((line, j) => (
        <polyline
          key={j}
          fill="none"
          stroke={j ? "#934417" : "#006b61"}
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          strokeDasharray={j ? "5 3" : undefined}
          points={line
            .map((v, i) => x(i) + "," + (45 - (42 * (v - low)) / span))
            .join(" ")}
        />
      ))}
      {active != null && (
        <line
          x1={x(active)}
          x2={x(active)}
          y1="0"
          y2="48"
          stroke="currentColor"
        />
      )}
    </svg>
  );
}
function Timeline({ story, dataset }: Props) {
  const rates = (rs: RecordRow[], official: Row[]) => {
    const out = new Map<number, number>();
    for (const r of rs) {
      const n = monthNumber(r.period),
        old = rs.find(
          (o) =>
            o.period === iso(n - 12) && o.base === r.base && o.unit === r.unit,
        );
      const direct = official.find((o) => o.n === n)?.peer;
      const v = direct ?? growth(r.value, old?.value);
      if (v != null) out.set(n, v);
    }
    return out;
  };
  const all = compare(
      rates(dataset.records, []),
      rates(dataset.consumer, story.rows),
    ),
    [range, zoom] = useState(12),
    [date, set] = useState(all.at(-1)?.n);
  const points = all.filter((r) => !range || r.n > all.at(-1)!.n - range);
  const r = points.find((x) => x.n === date) ?? points.at(-1);
  if (!r) return <p>No comparable history available.</p>;
  const together = points.filter((t) => t.w && t.c && t.w === t.c).length,
    opposite = points.filter((t) => t.w && t.c && t.c !== t.w).length;
  const sorted = [...points].sort((a, b) => a.gap - b.gap);
  const arrow = (s: number | null) =>
    s == null ? "·" : s === 0 ? "→" : s > 0 ? "↑" : "↓";
  return (
    <Scene
      num={3}
      name="retail"
      title="Do wholesale price changes reach consumers?"
      copy="The baskets differ. Inflation rates can move together or diverge, and their timing alone cannot establish a cause."
    >
      <div className="tools">
        {[6, 12, 0].map((m, i) => (
          <button key={m} aria-pressed={range === m} onClick={() => zoom(m)}>
            {["6 months", "1 year", "All"][i]}
          </button>
        ))}
        <Dates id="wpi" n={r.n} set={set} dates={points.map((x) => x.n)} />
      </div>
      <small>
        Solid WPI · Dashed CPI · Arrows WPI over CPI. Arrows show changes in
        annual inflation from the previous month. A dot means no comparison.
      </small>
      <Trend
        lines={[points.map((t) => t.price), points.map((t) => t.consumer)]}
        title="Annual inflation · WPI solid · CPI dashed"
        active={points.indexOf(r)}
        choose={(j) => set(points[j].n)}
      />
      <div className="timeline">
        {points.map((t) => (
          <button
            key={t.n}
            aria-label={
              period("wpi", t.n) +
              " WPI " +
              fmt(t.price) +
              " CPI " +
              fmt(t.consumer)
            }
            aria-pressed={t.n === r.n}
            onClick={() => set(t.n)}
          >
            {arrow(t.w)}
            <br />
            {arrow(t.c)}
          </button>
        ))}
      </div>
      <div className="labResult" role="status">
        <b>
          {period("wpi", r.n)} · WPI {fmt(r.price)} · CPI {fmt(r.consumer)}
        </b>
        <p>
          Wholesale minus consumer inflation · {pp(r.gap)} ·{" "}
          {Math.abs(r.gap) < 0.1
            ? "Rates nearly equal"
            : r.w == null || r.c == null
              ? "No previous comparison"
              : r.w * r.c < 0
                ? "Rates moved in opposite directions"
                : r.w === r.c
                  ? r.w > 0
                    ? "Both rates rose"
                    : r.w < 0
                      ? "Both rates fell"
                      : "Both rates held steady"
                  : r.w > r.c
                    ? "Wholesale inflation accelerated relative to CPI"
                    : "Household inflation accelerated relative to WPI"}
        </p>
      </div>
      <p>
        {together} moved together · {opposite} moved oppositely ·{" "}
        {points.length - together - opposite} flat or missing a prior rate
      </p>
      <div className="tools">
        {[sorted[0], sorted.at(-1)!].map((x, j) => (
          <button key={j} onClick={() => set(x.n)}>
            {j ? "Highest" : "Lowest"} gap · {period("wpi", x.n)} · {pp(x.gap)}
          </button>
        ))}
      </div>
      <details>
        <summary>Sources &amp; calculations · OEA and MoSPI</summary>
        <p>
          Annual change = (index ÷ comparable year-earlier index − 1) × 100. CPI
          uses published rates when paired in the chart, otherwise calculated
          rates. Historical indices may be linked across base changes.
        </p>
        {[dataset.records, dataset.consumer].map((a, j) => (
          <div key={j}>
            <b>{j ? "CPI" : "WPI"}</b>
            {a
              .filter((x) =>
                [r.n, r.n - 1, r.n - 12, r.n - 13].includes(
                  monthNumber(x.period),
                ),
              )
              .map((x) => (
                <p key={x.period}>
                  <a href={x.source}>{x.period} ↗</a> · {x.value} points · Base{" "}
                  {x.base} · {x.kind} · Retrieved {x.retrieved.slice(0, 10)}
                </p>
              ))}
          </div>
        ))}
      </details>
    </Scene>
  );
}
export function Explorer(props: Props & { release: ReactNode }) {
  const {
    story: { id },
    dataset,
  } = props;
  return (
    <>
      <Explore {...props} />
      <Ranking {...props} />
      {id === "cpi" ? (
        <Geography rows={dataset.rows} />
      ) : id === "iip" ? (
        <Ranking {...props} use />
      ) : id === "gdp" ? (
        <Demand rows={dataset.rows} />
      ) : (
        <Timeline {...props} />
      )}
      <details>
        <summary>Photographs &amp; licences</summary>
        <p>
          Illustrative photographs from Wikimedia Commons. Adaptations are
          cropped and resized under the corresponding licences.
        </p>
        {Object.entries(assets).map(([name, v]) => (
          <p key={name}>
            <a href={v.source}>{name}</a> · {v.author} ·{" "}
            <a href={v.terms || v.source}>{v.licence}</a>
          </p>
        ))}
        <ViewCredits />
      </details>
    </>
  );
}
