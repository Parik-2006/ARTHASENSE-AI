"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { pathFor } from "@/lib/indicator-view";
import { Art } from "@/components/forecasting/predict/art";
import {
  shift,
  fy,
  ratio,
  download,
  type Code,
} from "@/components/research/math";
import { cost, parse, at, compatible, show, type Reading } from "../life/math";
import { type Book, rate, rates, date, rupees, selection, pct } from "./model";
import { unpack, record, breakdown } from "./canonical";
import type { Payload } from "./load";
import { Chart, Evidence } from "./chart";
import { Refresh } from "./refresh";
import {Frame,Nearby,Images,Credits,type Photo} from "./photography";
import "./cinema.css";
import { Scene } from "./scene";

const topics = {
  cpi: "Household Prices",
  wpi: "Wholesale Prices",
  iip: "Industrial Activity",
  gdp: "Economic Growth",
};
type Props = { s: Book; x: Reading };
function Panel({
  n,
  image,
  aside,
  title,
  copy,
  children,
}: {
  n: number; image?:Photo; aside?: ReactNode;
  title: string;
  copy: string;
  children: ReactNode;
}) {
  return (
    <section className={image?"chapter cinema":"chapter"}>
      {image&&(n===1?<Frame name={image} hero/>:<Nearby><Frame name={image}/></Nearby>)}
      <div className={image?"caption":undefined}>
        <small>0{n} / 03</small>
        <h2>{title}</h2>
        <p>{copy}</p>{aside}
      </div>
      <div className="studio">{children}</div>
    </section>
  );
}
function Pick({
  items,
  i,
  set,
}: {
  items: string[];
  i: number;
  set: (i: number) => void;
}) {
  return (
    <div className="pick">
      {items.map((v, j) => (
        <button aria-pressed={j === i} key={v} onClick={() => set(j)}>
          {v}
        </button>
      ))}
    </div>
  );
}
function Dates({
  s,
  label,
  value,
  set,
}: {
  s: Book;
  label: string;
  value: string;
  set: (d: string) => void;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {!at(s, value) && <option value={value}>Choose a period</option>}
        {s.history.map((r) => (
          <option key={r.period} value={r.period}>
            {date(s.code, r.period)}
          </option>
        ))}
      </select>
    </label>
  );
}
function Stats({ items }: { items: Record<string, string> }) {
  return (
    <dl aria-live="polite">
      {Object.entries(items).map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
const groceries=[["rice","Rice"],["milk","Milk"],["vegetables","Vegetables"],["oil","Cooking oil"],["pulses","Pulses"],["fruit","Fruit"]] as const
const groceryNotes=["A change in the cost of a staple can affect many meals in a household budget.","Milk is often bought daily, so a small change per purchase can add up.","Seasonal supply can change the cost of fresh vegetables.","Cooking oil is an ingredient in many home-cooked meals.","Dal is a familiar source of protein in household food budgets.","The mix of fresh fruit families buy often changes with the season."]
function Household({ s, x }: Props) {
  const [product,pickProduct]=useState(0);const [amount, input] = useState("1000"),
    [end, to] = useState(x.period),
    [start, from] = useState(
      at(s, shift(x.period, -60))?.period ?? s.history[0].period,
    );
  const a = at(s, start),
    b = at(s, end),
    v = parse(amount, 0.01),
    result = a && b && start < end ? cost(a, b, v) : null;
  const money = rupees.format,
    years = [1, 3, 5, 10];
  return (
    <>
      <Panel
        image="market" n={1}
        title="Why does everything feel expensive?"
        copy="Compare the same basket twice. The estimates use national CPI. The groceries are illustrations."
      >
        <div className="grocer">
          <Images items={groceries} value={product} onPick={pickProduct} label="Everyday groceries"/>
        </div>
        <p role="status" className="explain" key={product}>{groceryNotes[product]} <small>Illustrative items. Costs follow national CPI, not individual prices.</small></p>
        <label>
          Basket budget in earlier rupees
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => input(e.target.value)}
          />
        </label>
        {result ? (
          <><div className="twins" aria-live="polite">
            {[start, end].map((d, j) => (
              <div key={d}>
                <span>{date("cpi", d)}</span>
                <Frame name="basket" alt="Woven basket with fruit and carrots"/>
                <strong key={amount + start + end}>
                  {money(j ? result.later : v)}
                </strong>
                <small>Same quantity</small>
              </div>
            ))}
          </div><div className="explain costUpdate" key={amount+start+end}><strong>{result.later===v?"Same cost":money(Math.abs(result.later-v))+(result.later>v?" more":" less")} for the same basket.</strong><p>What {money(v)} bought in {date("cpi",start)} would cost approximately {money(result.later)} in {date("cpi",end)}.</p></div></>
        ) : (
          <p role="alert">
            {!Number.isFinite(v)
              ? "Enter ₹0.01 to ₹1,00,00,00,000."
              : "Choose two comparable months in chronological order below."}
          </p>
        )}
      </Panel>
      <Panel
        image="grains" n={2}
        title="Travel through prices"
        copy="Slide back in time or choose two custom months. The basket and wallet follow your dates."
      >
        <div className="pair">
          <Dates label="Earlier month" value={start} set={from} s={s} />
          <Dates label="Later month" value={end} set={to} s={s} />
        </div>
        {s.history.length > 1 && (
          <input
            type="range"
            aria-label="Travel to earlier month"
            aria-valuetext={date("cpi", start)}
            min="0"
            max={s.history.length - 1}
            value={s.history.findIndex((r) => r.period === start)}
            onChange={(e) => from(s.history[+e.target.value].period)}
          />
        )}
        <div className="pick">
          {years.map((n) => (
            <button
              key={n}
              disabled={!at(s, shift(end, -12 * n))}
              aria-pressed={start === shift(end, -12 * n)}
              onClick={() => from(shift(end, -12 * n))}
            >
              {n}Y
            </button>
          ))}
        </div>
        {a && b && start < end && compatible(a, b) ? (
          <Stats key={amount+start+end} items={{
              "Earlier cost": result ? money(v) : "Unavailable",
              "Later cost": result ? money(result.later) : "Unavailable",
              Cumulative: pct(cost(a, b, 1)!.change),
            }}
          />
        ) : (
          <p>Choose a later end month on a comparable base.</p>
        )}
        {result && (
          <p>
            CPI moved from {show(a!.value)} to {show(b!.value)} points. The same
            basket{" "}
            {result.change === 0
              ? "cost the same"
              : "cost " +
                money(Math.abs(result.later - v)) +
                (result.change > 0 ? " more" : " less")}{" "}
            over this interval.
          </p>
        )}
      </Panel>
      <Panel
        image="shop" n={3}
        title="How much is your money worth?"
        copy="Hold the number of rupees fixed. The wallet shows how much that amount in the later month buys in earlier rupees."
      >
        <label>
          Fixed amount (₹)
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => input(e.target.value)}
          />
        </label>
        {result ? (
          <>
            <p>{date("cpi",start)} → {date("cpi",end)}</p>
            <div className="cashPair"><Frame name="wallet" alt="Leather wallet"/><div className="wallet">
              <span
                style={{
                  width: (100 * result.power) / Math.max(v, result.power) + "%",
                }}
              />
              {money(result.power)}
            </div></div><p className="explain">{result.later>=v?"Extra needed":"Savings"} for the same basket · {money(Math.abs(result.later-v))}</p>
            <Stats
              items={{
                "Later cash": money(v),
                "Earlier buying power": money(result.power),
                "Change in power": pct(ratio(result.power, v)),
              }}
            />
          </>
        ) : (
          <p>Check the amount and dates above.</p>
        )}
        <Link href="/scenarios">Is my salary keeping up? →</Link>
      </Panel>
    </>
  );
}
const journeys = [
  [
    "Wheat grows on farms.",
    "A bakery turns flour into biscuits.",
    "Distributors buy cartons.",
    "Shops sell individual packets.",
    "A family buys biscuits.",
  ],
  [
    "Farmers harvest cotton.",
    "Mills weave cloth and tailors sew shirts.",
    "Wholesalers buy batches.",
    "Retailers display shirts.",
    "A household buys a shirt.",
  ],
  [
    "Farmers harvest paddy.",
    "Mills remove the husk.",
    "Traders buy sacks of grain.",
    "Shops weigh smaller quantities.",
    "A family cooks rice.",
  ],
];
const stages = ["Farm", "Factory", "Wholesale", "Retail", "Home"];
function Wholesale({ s, x, cpi }: Props & { cpi: Book }) {
  const [item, choose] = useState(0),
    [i, set] = useState(0),
    [parts, update] = useState([40, 15, 15, 30]),
    [month, select] = useState(x.period);
  const total = parts.reduce((a, b) => a + b, 0),
    a = rate(s, at(s, month)),
    b = rate(cpi, at(cpi, month));
  return (
    <>
      <Panel
        image="dock" n={1}
        title="Before it reaches your home"
        copy="Follow a product from farm to family. The wholesale price index tracks goods at an earlier stage than the retail checkout."
      >
        <Pick items={["Biscuits", "Shirt", "Rice"]} i={item} set={choose} />
        <Scene kind="road" active={i} />
        <Pick items={stages} i={i} set={set} />
        <p role="status">{journeys[item][i]}</p>
      </Panel>
      <Panel
        image="plant" n={2}
        title="Why do wholesale prices change?"
        copy="Try building a hypothetical ₹100 production cost. Adjust the rupee inputs. These illustrative costs do not predict prices or measure WPI."
      >
        {["Raw materials", "Fuel", "Transport", "Production"].map((name, j) => (
          <label key={name}>
            {name} · ₹{parts[j]}
            <input
              type="range"
              min="0"
              max="100"
              value={parts[j]}
              onChange={(e) =>
                update(parts.map((v, k) => (j === k ? +e.target.value : v)))
              }
            />
          </label>
        ))}
        <Stats
          items={{
            "Starting cost": "₹100",
            "New cost": "₹" + total,
            Change: pct(ratio(total, 100)),
          }}
        />
        <button onClick={() => update([40, 15, 15, 30])}>Reset costs</button>
      </Panel>
      <Panel
        image="mandi" n={3}
        title="Wholesale vs retail"
        copy="Compare annual rates in the same month. Different goods, services, weights and margins mean these measures can move apart."
      >
        <Dates label="Comparison month" s={s} value={month} set={select} />
        <Scene kind="market" active={0} />
        <Stats
          items={{
            "Warehouse · WPI": pct(a),
            "Shop · CPI": pct(b),
            "Gap in points":
              a === null || b === null ? "Unavailable" : show(a - b),
          }}
        />
        <p>
          WPI uses changes in index values. CPI uses the{" "}
          {b == null
            ? "unavailable"
            : cpi.rates[month] == null
              ? "calculated"
              : "published"}{" "}
          annual rate.
        </p>
      </Panel>
    </>
  );
}
const city = ["Manufacturing", "Mining", "Electricity"];
function Industry({ s, x }: Props) {
  const [i, set] = useState(0),
    [step, build] = useState(0),
    [month, select] = useState(x.period);
  const year = month.slice(0, 4),
    years = Array.from(new Set(s.history.map((r) => r.period.slice(0, 4))));
  const sorted = s.history
    .filter((o) => o.period.startsWith(year) && rate(s, o) != null)
    .sort((a, b) => rate(s, b)! - rate(s, a)!);
  const label = (r?: Reading) =>
    r ? date("iip", r.period) + " · " + pct(rate(s, r)) : "Unavailable";
  return (
    <>
      <Panel
        n={1}
        title="Inside India’s industrial engine"
        copy="The industrial production index measures changes in output. Explore three parts of the system."
      >
        <Scene kind="city" active={i} />
        <Pick items={city} i={i} set={set} />
        <p role="status">
          {
            [
              "Factories turn materials into goods such as engines and textiles.",
              "Mines supply minerals used in steel and power generation.",
              "Power stations supply energy to workshops and large plants.",
            ][i]
          }
        </p>
      </Panel>
      <Panel
        n={2}
        title="When was India producing more?"
        copy="Each month compares total production with the same month a year earlier. The strongest and weakest rates use available months only."
      >
        <label>
          Calendar year
          <select
            value={year}
            onChange={(e) =>
              select(
                s.history.find((o) => o.period.startsWith(e.target.value))!
                  .period,
              )
            }
          >
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </label>
        <div className="months">
          {Array.from({ length: 12 }, (_, j) => {
            const d = shift(year + "-01-01", j),
              v = rate(s, at(s, d));
            return (
              <button
                key={d}
                disabled={v === null}
                aria-pressed={month === d}
                onClick={() => select(d)}
                style={{
                  background:
                    v === null
                      ? ""
                      : "color-mix(in srgb, " +
                        (v < 0 ? "var(--ind-gdp)" : "var(--ind-cpi)") +
                        " " +
                        Math.min(22, 5 + Math.abs(v)) +
                        "%,var(--surface))",
                }}
              >
                {date("iip", d).slice(0, 3)}
                <br />
                {v == null
                  ? "—"
                  : (v > 0 ? "↑ " : v < 0 ? "↓ " : "= ") + pct(v)}
              </button>
            );
          })}
        </div>
        <Stats
          items={{
            "Year on year": label(at(s, month)),
            Strongest: label(sorted[0]),
            Weakest: label(sorted.at(-1)),
          }}
        />
        <p>
          Arrows show direction. A dash means no comparable reading.{" "}
          {rate(s, at(s, month)) != null &&
            s.rates[month] == null &&
            "Selected change calculated from index levels."}
        </p>
      </Panel>
      <Panel
        n={3}
        title="How industries connect"
        copy="Build a car and trace the inputs a factory depends on."
      >
        <Scene kind="car" active={step} />
        <Pick
          items={["Steel", "Body", "Tyres", "Battery", "Assembly", "Power"]}
          i={step}
          set={build}
        />
        <p role="status">
          {
            [
              "Mining supplies ore for steel.",
              "Presses shape steel into body panels.",
              "Rubber processors make tyres.",
              "Chemical and electrical suppliers make cells.",
              "Workers fit components on the line.",
              "Electricity powers the machinery at every stage.",
            ][step]
          }
        </p>
        <Link href="/forecasting/iip">Explore industrial forecasts →</Link>
      </Panel>
    </>
  );
}
const places = [
  "Fields",
  "Factories",
  "Construction",
  "Banks",
  "IT",
  "Shops",
  "Transport",
  "Public services",
];
const groups: Record<string, string> = {
  agriculture: "Agriculture",
  manufacturing: "Manufacturing",
  construction: "Construction",
  financial: "Finance, property & professional services",
  trade: "Trade, transport & hospitality",
  public: "Public & other services",
  electricity: "Utilities",
  mining: "Mining",
};
export function fiscal(s: Book) {
  return s.history.flatMap((r) => {
    if (!r.period.endsWith("-04-01")) return [];
    const q = [0, 3, 6, 9].map((n) => at(s, shift(r.period, n)));
    return q.every((x) => compatible(x, r))
      ? [{ ...r, value: q.reduce((v, x) => v + x!.value, 0) }]
      : [];
  });
}
function Growth({ s, x }: Props) {
  const [i, set] = useState(0),
    [year, choose] = useState(0),
    [period, select] = useState(x.period),
    [sector, pick] = useState(0);
  const parts = breakdown(s.sectors?.filter((r) => r.period === period) ?? []),
    selected = parts[sector];
  const colors = [
    "#65987c",
    "#d38254",
    "#9392d3",
    "#6196bc",
    "#c49932",
    "#c06d78",
    "#598688",
    "#ad8a6b",
  ];
  const gradient = parts
    .map((p, j) => {
      const start = parts
        .slice(0, j)
        .reduce((sum, part) => sum + part.share, 0);
      return colors[j] + " " + start + "% " + (start + p.share) + "%";
    })
    .join(",");
  return (
    <>
      <Panel
        image="fields" n={1}
        title="What makes India grow?"
        copy="Explore the work behind real GDP. Each part of the economy creates value through goods or services."
      >
        <Scene kind="land" active={i} />
        <Pick items={places} i={i} set={set} />
        <p role="status">
          {
            [
              "Farms produce crops and livestock.",
              "Factories turn inputs into finished goods.",
              "Builders create homes and infrastructure.",
              "Banks provide financial services.",
              "Developers create software and support services.",
              "Retailers distribute goods.",
              "Freight networks move goods between markets.",
              "Schools and hospitals deliver public services.",
            ][i]
          }
        </p>
      </Panel>
      <Panel
        image="city" n={2}
        title="India’s journey through time"
        copy="Compare real output at constant prices. Annual totals require all four quarters from April through March."
      >
        <Pick items={["Quarterly", "Financial years"]} i={year} set={choose} />
        <Output key={year} rows={year ? fiscal(s) : s.history} year={!!year} />
      </Panel>
      <Panel
        image="campus" n={3}
        title="Where does India’s ₹100 come from?"
        copy="Split ₹100 of real gross value added (GVA) by sector. GDP also includes product taxes less subsidies. These are shares of GVA."
      >
        <Dates s={s} label="GVA quarter" value={period} set={select} />
        {selected ? (
          <>
            <div
              className="coin"
              style={{ background: "conic-gradient(" + gradient + ")" }}
            >
              <strong>{rupees.format(selected.share)}</strong>
            </div>
            <p role="status">
              {groups[selected.name]} · {show(selected.value)} crore rupees
            </p>
            <div className="segments">
              {parts.map((p, j) => (
                <button
                  key={p.name}
                  aria-pressed={sector === j}
                  onClick={() => pick(j)}
                >
                  <i style={{ background: colors[j] }} />
                  {groups[p.name]} · {rupees.format(p.share)}
                </button>
              ))}
            </div>
            <small>Rounded amounts may vary by a few paise.</small>
          </>
        ) : (
          <p>
            Complete sector totals unavailable for this quarter. Choose another
            quarter.
          </p>
        )}
      </Panel>
    </>
  );
}
function Output({ rows, year }: { rows: Reading[]; year: boolean }) {
  const [a, start] = useState(rows[0]?.period),
    [b, end] = useState(rows.at(-1)?.period);
  const x = rows.find((r) => r.period === a),
    y = rows.find((r) => r.period === b);
  const label = (r: Reading) =>
    year ? fy(r.period).slice(3) : fy(r.period) + " · " + date("gdp", r.period);
  if (rows.length < 2)
    return (
      <p>
        Two complete periods are needed. Try quarterly data or see the{" "}
        <Link href="/intelligence/history">archive</Link>.
      </p>
    );
  const options = rows.map((r) => (
    <option key={r.period} value={r.period}>
      {label(r)}
    </option>
  ));
  return (
    <>
      <div className="pair">
        <label>
          From
          <select value={a} onChange={(e) => start(e.target.value)}>
            {options}
          </select>
        </label>
        <label>
          To
          <select value={b} onChange={(e) => end(e.target.value)}>
            {options}
          </select>
        </label>
      </div>
      {x && y && x.period < y.period && compatible(x, y) ? (
        <>
          {[x, y].map((r) => (
            <div
              className="bar"
              key={r.period}
              style={{
                width: (r.value * 100) / Math.max(x.value, y.value) + "%",
              }}
            />
          ))}
          <Stats
            items={{
              "Earlier ₹ crore": show(x.value),
              "Later ₹ crore": show(y.value),
              "Calculated change": pct(ratio(y.value, x.value)),
            }}
          />
          <small>
            Change over the chosen interval, calculated from levels. Published
            annual rates may differ.
          </small>
        </>
      ) : (
        <p role="alert">
          Choose comparable periods with the earlier one first.{" "}
          <button
            onClick={() => {
              start(rows[0].period);
              end(rows.at(-1)!.period);
            }}
          >
            Compare {label(rows[0])} to {label(rows.at(-1)!)}
          </button>
        </p>
      )}
    </>
  );
}
function Inspect({ s, x }: Props) {
  const [index, select] = useState(-1),
    [level, set] = useState(false),
    [open, toggle] = useState(false);
  const r = record(s, x);
  return (
    <details onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>Historical chart, calculations & CSV</summary>
      {open && (
        <>
          <Evidence s={s} x={s.history[index] ?? x} />
          <p>
            Latest period · previous comparable rate · {pct(r.previousRate)} ·{" "}
            {r.revisions} archived versions for this period
          </p>
          <button onClick={() => set(!level)}>
            {level ? "Show annual rates" : "Show levels"}
          </button>
          <Chart
            s={s}
            list={s.history}
            level={level}
            index={index}
            select={select}
            history
          />
          <button
            onClick={() =>
              download(
                s.code + "-story",
                s.history.map((o) => record(s, o)),
              )
            }
          >
            Download observations CSV
          </button>
        </>
      )}
    </details>
  );
}
export function Atlas({ data }: { data: Payload }) {
  const books = useMemo(() => unpack(data), [data]),
    params = useSearchParams(),
    router = useRouter();
  const k = selection(params.get("indicator") ?? params.get("topic") ?? "cpi"),
    s = books.find((v) => v.code === k)!,
    { x, r } = rates(s);
  useEffect(() => {
    function legacy() {
      const h = location.hash;
      if (["#travel", "#gdp-analysis", "#revisions"].includes(h))
        location.replace(
          "/intelligence/" +
            (h === "#travel" ? "explorer" : "research") +
            location.search +
            h,
        );
    }
    legacy();
    window.addEventListener("hashchange", legacy);
    return () => window.removeEventListener("hashchange", legacy);
  }, []);
  return (
    <div className="atlas" style={{ color: "var(--ind-" + k + ")" }}>
      <Refresh />
      <nav className="econTabs" aria-label="Economic topics">
        {(Object.keys(topics) as Code[]).map((code) => (
          <a
            key={code}
            style={{ color: "var(--ind-" + code + ")" }}
            href={"/intelligence?indicator=" + code}
            aria-current={k === code ? "page" : undefined}
            onClick={(e) => {
              if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              if (k !== code)
                window.history.pushState(null, "", e.currentTarget.href);
              e.currentTarget.parentElement?.scrollIntoView({
                block: "nearest",
              });
              if (window.scrollY > 220) window.scrollTo(0, 0);
            }}
          >
            <Art code={code} />
            <span>
              {topics[code]}
              <small>{code.toUpperCase()}</small>
            </span>
          </a>
        ))}
      </nav>
      <div
        key={k + ":" + x?.period + ":" + x?.release}
        className="topic"
        data-topic={k}
      >
        {x ? (
          <>
            <p className="context">
              {date(k, x.period)} · {k.toUpperCase()} · {pct(r)} year on year{" "}
              {r !== null &&
                (s.rates[x.period] == null
                  ? "(calculated)"
                  : "(published)")}{" "}
              · <Link href={pathFor(k)}>Detailed {k.toUpperCase()} data ↗</Link>
            </p>
            {(s.delayed || s.missingRates) && (
              <p role="alert">
                Release check incomplete. Data may be stale.{" "}
                <button onClick={() => router.refresh()}>Retry</button>
              </p>
            )}
            {k === "cpi" ? (
              <Household s={s} x={x} />
            ) : k === "wpi" ? (
              <Wholesale
                s={s}
                x={x}
                cpi={books.find((b) => b.code === "cpi")!}
              />
            ) : k === "iip" ? (
              <Industry s={s} x={x} />
            ) : (
              <Growth s={s} x={x} />
            )}
            <Inspect s={s} x={x} />{k!=="iip"&&<Credits/>}
          </>
        ) : (
          <p role="alert">
            Verified {k.toUpperCase()} readings unavailable.{" "}
            <button onClick={() => router.refresh()}>Retry</button>
          </p>
        )}
        <nav className="further">
          <Link href={"/forecasting/" + k}>Explore forecasts →</Link>
          <Link href={"/intelligence/explorer?indicator=" + k}>
            Briefing & time travel →
          </Link>
          <Link href="/intelligence/research">Research & revisions →</Link>
          <Link href="/intelligence/history">Historical explorer →</Link>
        </nav>
      </div>
    </div>
  );
}
