import { useState } from "react";
import { period, num, step } from "@/components/overview/pulse-data";
import {
  amount,
  basket,
  fmt,
  level,
  sectors,
  heat,
  explain,
  type Story,
  type Row,
} from "./economics";

export function Money({ story }: { story: Story }) {
  const data = [...(story.back ?? []), ...story.rows].filter(
    (r) => r.level != null && r.level > 0,
  );
  const start = Math.max(0, data.length - 61);
  const [text, set] = useState("1000"),
    [i, from] = useState(start),
    [j, to] = useState(data.length - 1);
  if (!data.length) return <p>No comparable index levels.</p>;
  const a = data[i],
    b = data[j],
    result = basket(text, a, b);
  const date = (r: Row) => period("cpi", r.n);
  return (
    <section className="feature halves" id="activity">
      <div>
        <div className="eyebrow">Purchasing power · General CPI</div>
        <h2>
          What happened to{" "}
          {result ? amount(Number(text)).replace(".00", "") : "your money"}?
        </h2>
        <label>
          Starting amount (₹)
          <input
            inputMode="decimal"
            value={text}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <div className="tools">
          {[100, 500, 1000, 5000, 10000].map((v) => (
            <button key={v} onClick={() => set(String(v))}>
              ₹{num(v)}
            </button>
          ))}
        </div>
        <div className="line">
          {["Earlier month", "Later month"].map((name, k) => (
            <label key={name}>
              {name}
              <select
                aria-label={name}
                value={k ? j : i}
                onChange={(e) => (k ? to : from)(+e.target.value)}
              >
                {data.map((r, m) => (
                  <option key={r.n} value={m}>
                    {date(r)}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <input
          aria-label="Move earlier month"
          type="range"
          min="0"
          max={data.length - 1}
          value={i}
          aria-valuetext={date(a)}
          onChange={(e) => from(+e.target.value)}
        />
        <div className="tools">
          {[12, 36, 60].map((months) => {
            const index = data.findIndex(
              (r) => r.n === data.at(-1)!.n - months,
            );
            return index < 0 ? null : (
              <button
                key={months}
                onClick={() => {
                  from(index);
                  to(data.length - 1);
                }}
              >
                {months === 12 ? "Last year" : "Last " + months / 12 + " years"}
              </button>
            );
          })}
        </div>
        <button
          onClick={() => {
            set("1000");
            from(start);
            to(data.length - 1);
          }}
        >
          Reset example
        </button>
      </div>
      <div className="wash" aria-live="polite">
        {result ? (
          <>
            <p>To buy the same basket in {date(b)} you’d need</p>
            <strong className="figure">{amount(result.later)}</strong>
            <div className="rail">
              <i
                style={{
                  width:
                    (100 * result.later) /
                      Math.max(result.earlier, result.later) +
                    "%",
                }}
              />
            </div>
            <p>
              {amount(+text)} in {date(b)} has this much buying power in{" "}
              {date(a)}
            </p>
            <strong className="figure">{amount(result.earlier)}</strong>
            <div className="rail">
              <i
                style={{
                  width:
                    (100 * result.earlier) /
                      Math.max(result.earlier, result.later) +
                    "%",
                }}
              />
            </div>
            <p>Total price change · {fmt(result.change)}</p>
            <details>
              <summary>How is this calculated?</summary>
              <p>
                Multiply {amount(+text)} by {b.level} ÷ {a.level} for the later
                cost. Reverse the ratio for earlier buying power. Subtract one
                from the first ratio and multiply by 100 for the percentage
                change.
              </p>
            </details>
          </>
        ) : (
          <p role="alert">
            {i > j
              ? "Choose an earlier month that precedes or matches the later month."
              : "Enter ₹0.01 to ₹10,00,00,00,000 with up to two decimal places."}
          </p>
        )}
        <small>
          Base {story.base}.{" "}
          {a.back || b.back
            ? "Uses MoSPI’s official back series through Dec 2024. "
            : "Current series. "}
          Only the general basket is available. Individual purchases may differ.
          Your amount stays on this page.
        </small>
      </div>
    </section>
  );
}
const roles: Record<string, string> = {
  agriculture: "Farms, forestry and fishing supply food and materials.",
  manufacturing:
    "Factories turn materials into goods such as machinery and textiles.",
  mining: "Mines extract minerals and fuel.",
  electricity: "Energy networks supply electricity for homes and industry.",
  construction: "Builders create homes, roads and infrastructure.",
  trade: "Trade and transport help goods and services reach customers.",
  financial:
    "Financial and business services support borrowing, property and professional work.",
  public:
    "Public administration and other services include activities such as education.",
  water: "Water systems collect, treat and distribute water.",
};
type Props = { story: Story; n: number; pick: (n: number) => void };
function DatePick({ story, n, pick }: Props) {
  return (
    <label>
      Inspect {story.id === "gdp" ? "quarter" : "month"}{" "}
      <select
        aria-label={story.id === "gdp" ? "Inspect quarter" : "Inspect month"}
        value={n}
        onChange={(e) => pick(+e.target.value)}
      >
        {story.rows.map((r) => (
          <option key={r.n} value={r.n}>
            {period(story.id, r.n)}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Engines(props: Props) {
  const { story, n } = props;
  const [key, set] = useState("");
  const list = sectors(story.groups, n),
    g = list.find((r) => r.key === key);
  const now = story.rows.find((r) => r.n === n)!,
    prior = story.rows.find((r) => r.n === n - step("gdp"));
  const past = (g?.rows ?? story.rows).find((r) => r.n === n - 12);
  const current = g ? g.now : now;
  return (
    <section id="activity" className="feature">
      <div className="line">
        <h2>The engines of India</h2>
        <DatePick {...props} />
      </div>
      <p>
        Gross value added (GVA) measures what each industry adds after
        subtracting inputs. GDP adds product taxes and subtracts product
        subsidies. Select an industry to see how its output changed.
      </p>
      <div className="halves">
        <div>
          <div className="eyebrow">
            Industry ·{" "}
            {list[0]?.share != null ? "Share of real GVA" : "Annual growth"}
          </div>
          {list.length ? (
            list.map((r) => (
              <button
                className="industry"
                key={r.key}
                aria-pressed={key === r.key}
                onClick={() => set(r.key)}
              >
                <span>{r.key[0].toUpperCase() + r.key.slice(1)}</span>
                <span className="rail">
                  <i style={{ width: (r.share ?? 0) + "%" }} />
                </span>
                <b>{fmt(r.share ?? r.now?.rate)}</b>
              </button>
            ))
          ) : (
            <p>Sector data unavailable for this base.</p>
          )}
        </div>
        <div className="wash">
          <div className="eyebrow">
            {period("gdp", n)} · {g ? "Industry GVA" : "Real GDP"}
          </div>
          <h3>{g?.label ?? "Whole economy"}</h3>
          <strong className="figure">{fmt(current?.rate)}</strong> annual growth
          <p>{g ? roles[key] : explain("gdp", now, prior)}</p>
          {g && current?.rate != null && past?.rate != null && (
            <p>
              Annual growth was {fmt(past.rate)} in {period("gdp", n - 12)}.
              Change in the growth rate ·{" "}
              {fmt(current.rate - past.rate, " percentage points")}.
            </p>
          )}
          <p>
            {current ? level("gdp", current.level) : "Value unavailable"} ·{" "}
            {period("gdp", n)}
          </p>
          <p>
            {past ? level("gdp", past.level) : "Value unavailable"} ·{" "}
            {period("gdp", n - 12)}
          </p>
          {g && (
            <p>
              {g.share != null
                ? fmt(g.share) +
                  " of total GVA. This share measures size, not contribution to GDP growth."
                : "Shares unavailable for this quarter."}
            </p>
          )}
          <button onClick={() => set("")}>Whole economy</button>
        </div>
      </div>
      <small>
        MoSPI · constant {story.base} prices · latest stored estimates,
        including revisions. Shares use total GVA and exclude the total from the
        industry list.
      </small>
    </section>
  );
}
const stages = [
  [
    "Raw materials",
    "A producer obtains inputs such as cotton.",
    "M5 30L20 9l15 21ZM13 30l7-12 7 12",
  ],
  [
    "Production",
    "A mill turns inputs into fabric. Processing changes the product.",
    "M4 33V16l10 6v-8l10 7V6h7l4 27ZM10 27h4m5 0h4",
  ],
  [
    "Wholesale",
    "Goods may be traded in bulk. WPI follows selected goods at wholesale prices.",
    "M4 14l16-9 16 9v20H4ZM11 34V20h18v14M11 26h18",
  ],
  [
    "Retail",
    "A shop sells finished goods. Its mix and prices can differ from wholesale markets.",
    "M6 16v18h28V16M3 16L8 6h24l5 10ZM14 34V23h10v11",
  ],
  [
    "Households",
    "CPI tracks goods and services bought by households.",
    "M4 17h32l-5 17H9ZM11 17l6-11m12 11L23 6M15 22v7m10-7v7",
  ],
];
export function Journey({ story, n }: Props) {
  const [stage, set] = useState(2);
  const r = story.rows.find((v) => v.n === n)!;
  return (
    <section id="activity" className="feature">
      <div className="eyebrow">Illustration · No commodity price estimates</div>
      <h2>From cotton to your wardrobe</h2>
      <div className="stages">
        {stages.map(([name, , path], i) => (
          <button key={name} aria-pressed={stage === i} onClick={() => set(i)}>
            <Icon path={path} />
            {name}
          </button>
        ))}
      </div>
      <p aria-live="polite">
        Step {stage + 1} of {stages.length} · {stages[stage][1]}
      </p>
      <div className="wash">
        <h3>{period("wpi", n)}</h3>
        <p>
          {r.peer == null || r.rate == null
            ? "No matching annual rates for this month."
            : "Wholesale inflation was " +
              fmt(r.rate) +
              " and consumer inflation was " +
              fmt(r.peer) +
              ". The difference was " +
              fmt(r.rate - r.peer, " percentage points") +
              "."}
        </p>
        <small>
          Different baskets and weights can move differently. The gap does not
          measure profit or predict retail prices. Only the all-commodities
          index is stored. This illustration does not trace individual prices.
        </small>
      </div>
    </section>
  );
}
function Icon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true">
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}
const icons: Record<string, string> = {
  manufacturing: stages[1][2],
  mining: "M4 12L17 6l18 6-18 7ZM4 20l13 7 18-7M4 28l13 7 18-7",
  electricity: "M22 3L8 23h11l-2 14 15-22H20Z",
  water: "M20 4Q-4 34 20 36Q44 34 20 4Z",
};
export function Production(props: Props) {
  const { story, n, pick } = props;
  const [key, set] = useState("");
  const group = story.groups.find((g) => g.key === key),
    rows = group?.rows ?? story.rows;
  const now = rows.find((r) => r.n === n),
    total = story.rows.find((r) => r.n === n);
  const years = Array.from(
    new Set(story.rows.map((r) => Math.floor(r.n / 12))),
  );
  return (
    <section id="activity" className="feature">
      <div className="line">
        <h2>Inside India’s industries</h2>
        <DatePick {...props} />
      </div>
      <div className="stages">
        <button aria-pressed={!key} onClick={() => set("")}>
          All industries
        </button>
        {story.groups.map((g) => (
          <button
            key={g.key}
            aria-pressed={key === g.key}
            onClick={() => set(g.key)}
          >
            <Icon path={icons[g.key] ?? stages[1][2]} />
            {g.label}
          </button>
        ))}
      </div>
      {!story.groups.length && (
        <p>Sector series unavailable. Showing general production.</p>
      )}
      <p>{group ? roles[key] : "Production volume across industries."}</p>
      <div className="wash">
        <h3>
          {period("iip", n)} · {group?.label ?? "General"}
        </h3>
        <p>
          Index {fmt(now?.level, "")} · Annual growth {fmt(now?.rate)} · Overall
          IIP {fmt(total?.rate)}
        </p>
        <p>
          Same month across years ·{" "}
          {rows
            .filter((r) => r.n % 12 === n % 12)
            .map((r) => Math.floor(r.n / 12) + " " + fmt(r.rate))
            .join(" / ")}
        </p>
      </div>
      <h3>Production by month</h3>
      <small>
        Annual change · + higher · − lower · 0 unchanged · — missing. Deeper
        shading indicates larger changes, capped at 15%. Select a month for its
        level and annual change.
      </small>
      <div className="heat">
        <b>Year</b>
        {"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec"
          .split(" ")
          .map((m) => (
            <b key={m}>{m}</b>
          ))}
        {years.map((year) => (
          <div className="year" key={year}>
            <b>{year}</b>
            {Array.from({ length: 12 }, (_, i) => {
              const t = year * 12 + i,
                r = rows.find((x) => x.n === t),
                v = r?.rate;
              return (
                <button
                  key={t}
                  data-month={
                    "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(
                      " ",
                    )[i]
                  }
                  aria-label={period("iip", t) + " " + fmt(v)}
                  aria-pressed={n === t}
                  disabled={!r || !story.rows.some((x) => x.n === t)}
                  className={heat(v)}
                  style={
                    v
                      ? {
                          background:
                            "color-mix(in srgb, var(--tone) " +
                            Math.min(42, 10 + (Math.abs(v) * 32) / 15) +
                            "%,var(--surface))",
                        }
                      : {}
                  }
                  onClick={() => pick(t)}
                >
                  {v == null ? "—" : (v > 0 ? "+" : "") + num(v, 1)}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <small>
        Compare like months to reduce seasonal differences. Monthly readings are
        not seasonally adjusted. Incomplete years cannot stand in for full
        years.
      </small>
    </section>
  );
}
