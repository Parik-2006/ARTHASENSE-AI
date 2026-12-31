"use client";
import { Trade } from "./journey";
import { travel } from "./window";
import { SeriesNote } from "./references";
import { wholesale } from "./wholesale";
import {
  useReducer,
  useRef,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { tourReducer, type TourState, type TourAction } from "@/lib/guide";
import Link from "next/link";
import { pathFor } from "@/lib/indicator-view";
import { Art } from "@/components/forecasting/predict/art";
import { shift, fy, download, type Code } from "@/components/research/math";
import { cost, parse, at, compatible, show, type Reading } from "../life/math";
import { type Book, rate, rates, date, rupees, selection, pct } from "./model";
import { unpack, record, breakdown } from "./canonical";
import type { Payload } from "./load";
import { Chart, Evidence } from "./chart";
import { Refresh } from "./refresh";
import { Frame, Nearby, Images, Credits, type Photo } from "./photography";
import "./cinema.css";
import {
  examples,
  parts,
  simulate,
  latestPair,
  annualPair,
  annualExample,
  priceWords,
  direction,
  fiscal,
  outputPair,
  yearLabel,
  lakh,
} from "./learning";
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
  n: number;
  image?: Photo;
  aside?: ReactNode;
  title: string;
  copy: string;
  children: ReactNode;
}) {
  return (
    <section className={image ? "chapter cinema" : "chapter"}>
      {image &&
        (n === 1 ? (
          <Frame backdrop name={image} hero />
        ) : (
          <Nearby>
            <Frame backdrop name={image} />
          </Nearby>
        ))}
      <div className={image ? "caption" : undefined}>
        <small>0{n} / 03</small>
        <h2>{title}</h2>
        <p>{copy}</p>
        {aside}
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
const groceries = [
  ["rice", "Rice"],
  ["milk", "Milk"],
  ["vegetables", "Vegetables"],
  ["oil", "Cooking oil"],
  ["pulses", "Pulses"],
  ["fruit", "Fruit"],
] as const;
const groceryNotes = [
  "A change in the cost of a staple can affect many meals in a household budget.",
  "Milk is often bought daily, so a small change per purchase can add up.",
  "Seasonal supply can change the cost of fresh vegetables.",
  "Cooking oil is an ingredient in many home-cooked meals.",
  "Dal is a familiar source of protein in household food budgets.",
  "The mix of fresh fruit families buy often changes with the season.",
];
function Household({ s }: Props) {
  const params = useSearchParams();
  const [product, pickProduct] = useState(0);
  const [amount, input] = useState("5000"),
    [editing, focus] = useState(false);
  const [range, select] = useState(() => [
    params.get("from"),
    params.get("to"),
  ]);
  const w = travel(s.history, range[0], range[1]);
  const v = /^\d+(?:\.\d{0,2})?$/.test(amount) ? parse(amount, 0.01) : NaN;
  const money = rupees.format;
  if (!w)
    return (
      <>
        {(["market", "grains", "shop"] as const).map((image, i) => (
          <Panel
            key={image}
            n={i + 1}
            image={image}
            title={
              [
                "Why does everything feel expensive?",
                "Travel through prices",
                "Is your money losing its value?",
              ][i]
            }
            copy="Two comparable published CPI months from December 2025 onwards are needed."
          >
            <p>Check back after the next release.</p>
          </Panel>
        ))}
      </>
    );
  const { a, b, left, right, shortcuts, all } = w,
    start = a.period,
    end = b.period;
  const from = (d: string) => select([d, end]),
    to = (d: string) => select([start, d]);
  const result = cost(a, b, v);
  const powerChange = result ? 100 * (result.power / v - 1) : 0;
  const amountField = (value: string) =>
    input(
      /^\d{1,2}(?:,\d{2})*,\d{3}(?:\.\d{0,2})?$/.test(value)
        ? value.replaceAll(",", "")
        : value,
    );
  return (
    <>
      <Panel
        image="market"
        n={1}
        title="Why does everything feel expensive?"
        copy="Compare the same basket twice. The estimates use national CPI. The groceries are illustrations."
      >
        <div className="grocer">
          <Images
            items={groceries}
            value={product}
            onPick={pickProduct}
            label="Everyday groceries"
          />
        </div>
        <p role="status" className="explain" key={product}>
          {groceryNotes[product]}{" "}
          <small>
            Illustrative items. Costs follow national CPI, not individual
            prices.
          </small>
        </p>
        <label>
          Basket budget in earlier rupees
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => amountField(e.target.value)}
          />
        </label>
        {result ? (
          <>
            <div className="twins" aria-live="polite">
              {[start, end].map((d, j) => (
                <div key={d}>
                  <span>{date("cpi", d)}</span>
                  <Frame
                    name="basket"
                    alt="Woven basket with fruit and carrots"
                  />
                  <strong key={amount + start + end}>
                    {money(j ? result.later : v)}
                  </strong>
                  <small>Same quantity</small>
                </div>
              ))}
            </div>
            <div className="explain costUpdate" key={amount + start + end}>
              <strong>
                {result.later === v
                  ? "Same cost"
                  : money(Math.abs(result.later - v)) +
                    (result.later > v ? " more" : " less")}{" "}
                for the same basket.
              </strong>
              <p>
                What {money(v)} bought in {date("cpi", start)} would cost
                approximately {money(result.later)} in {date("cpi", end)}.
              </p>
            </div>
          </>
        ) : (
          <p role="alert">
            {!Number.isFinite(v)
              ? "Enter ₹0.01 to ₹1,00,00,00,000."
              : "Choose two comparable months in chronological order below."}
          </p>
        )}
        <SeriesNote
          book={s}
          rows={[a, b]}
          label="Basket sources"
          method="Illustrative · Earlier budget × later CPI ÷ earlier CPI."
        />
      </Panel>
      <Panel
        image="grains"
        n={2}
        title="Travel through prices"
        copy="Slide back in time or choose two custom months. The basket and wallet follow your dates."
      >
        <div className="pair">
          <Dates
            label="Earlier month"
            value={start}
            set={from}
            s={{ ...s, history: left }}
          />
          <Dates
            label="Later month"
            value={end}
            set={to}
            s={{ ...s, history: right }}
          />
        </div>
        <input
          type="range"
          aria-label="Travel to earlier month"
          aria-valuetext={date("cpi", start)}
          min={0}
          max={left.length - 1}
          disabled={left.length === 1}
          value={left.indexOf(a)}
          onChange={(e) => from(left[+e.target.value].period)}
        />
        <div className="pick">
          {shortcuts.map((z) => (
            <button
              key={z.label}
              aria-pressed={z.start === start}
              onClick={() => from(z.start)}
            >
              {z.label}
            </button>
          ))}
          <button
            aria-pressed={start === all[0] && end === all[1]}
            onClick={() => select([...all])}
          >
            All
          </button>
        </div>
        {a && b && start < end && compatible(a, b) ? (
          <Stats
            key={amount + start + end}
            items={{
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
        <SeriesNote
          book={s}
          rows={[a, b]}
          method="Calculated · Later CPI divided by earlier CPI, minus one, expressed as a percentage."
        />
      </Panel>
      <Panel
        image="shop"
        n={3}
        title="Is your money losing its value?"
        copy="Imagine keeping ₹5,000 in your wallet for several months. The money stays the same, but can you still buy the same groceries? Let’s find out."
      >
        <div className="pick">
          {[500, 1000, 5000, 10000].map((n) => (
            <button
              key={n}
              aria-pressed={v === n}
              onClick={() => input(String(n))}
            >
              ₹{show(n)}
            </button>
          ))}
          <button
            onClick={() => {
              const field = document.getElementById(
                "walletAmount",
              ) as HTMLInputElement;
              field.focus();
              field.select();
            }}
          >
            Custom amount
          </button>
        </div>
        <label>
          Cash held (₹)
          <input
            id="walletAmount"
            inputMode="decimal"
            value={editing || !Number.isFinite(v) ? amount : money(v)}
            onFocus={() => focus(true)}
            onBlur={() => focus(false)}
            onChange={(e) => amountField(e.target.value)}
          />
        </label>
        {result ? (
          <>
            <div className="twins purse">
              {[a, b].map((r, i) => (
                <div key={r.period}>
                  <span>{date("cpi", r.period)}</span>
                  <Frame name="wallet" />
                  <strong>{money(i ? result.power : v)}</strong>
                  <small>{i ? "Remaining" : "Original"} purchasing power</small>
                </div>
              ))}
            </div>
            <div role="status" className="explain">
              <strong>
                {powerChange < 0
                  ? "Your purchasing power fell by " +
                    money(v - result.power) +
                    "."
                  : powerChange > 0
                    ? "Your money can now buy more."
                    : "Your purchasing power stayed the same."}
              </strong>
              <p>
                You still have {money(v)} in cash.{" "}
                {powerChange === 0
                  ? "It buys the same basket in both months."
                  : "It buys " +
                    pct(Math.abs(powerChange)) +
                    (powerChange > 0 ? " more" : " less") +
                    " than in " +
                    date("cpi", start) +
                    "."}
              </p>
              <p>
                The same basket now costs {money(result.later)}
                {powerChange !== 0 &&
                  " (" +
                    money(Math.abs(result.later - v)) +
                    (powerChange < 0 ? " extra)." : " less).")}
              </p>
            </div>
            <details>
              <summary>How does this work? ↓</summary>
              <div className="miniLessons">
                <p>
                  <b>What is inflation?</b> When prices rise, the same money
                  usually buys fewer goods and services.
                </p>
                <p>
                  <b>What is purchasing power?</b> It’s how much you can buy
                  with your money. Both wallets show buying power in{" "}
                  {date("cpi", start)} rupees.
                </p>
                <p>
                  <b>How does ArthaSense calculate this?</b> We compare the
                  national Consumer Price Index for the two months you selected.
                  Your shopping mix may differ.
                </p>
              </div>
              <SeriesNote
                book={s}
                rows={[a, b]}
                label="See the calculation and source"
                method={
                  "Illustrative · Cash × earlier CPI ÷ later CPI = " +
                  money(v) +
                  " × " +
                  a.value +
                  " ÷ " +
                  b.value +
                  " = " +
                  money(result.power) +
                  ". Change = (buying power ÷ cash − 1) × 100 = " +
                  pct(powerChange) +
                  ". Basket cost = " +
                  money(v) +
                  " × " +
                  b.value +
                  " ÷ " +
                  a.value +
                  " = " +
                  money(result.later) +
                  "."
                }
              />
            </details>
          </>
        ) : (
          <p role="alert">
            Enter ₹0.01 to ₹1,00,00,00,000 with up to two decimal places.
          </p>
        )}
        <Link href="/scenarios">Is my salary keeping up? →</Link>
      </Panel>
    </>
  );
}
const products = [
  ["biscuit", "Biscuit packet"],
  ["shirt", "Cotton shirt"],
  ["sack", "Rice bag"],
  ["shoes", "Shoes"],
] as const;
const stages = [
  "Raw materials",
  "Manufacturing",
  "Transportation",
  "Wholesale distribution",
  "Retail shop",
  "Household",
];
const periods = [1, 3, 6, 12];
function WpiHistory({ s, x, item }: Props & { item: number }) {
  const [from, start] = useState(latestPair(s, x)),
    [to, end] = useState(x.period),
    [amount, input] = useState("500");
  const { result, title, source, code, provisional } = wholesale(
      s,
      item,
      from,
      to,
      amount,
    ),
    money = rupees.format;
  const [photo] = products[item];
  return (
    <>
      <p className="explain">
        <strong>{title}</strong> ·{" "}
        {source ? "Published WPI series" : "General index illustration"}
        <br />
        {source
          ? ""
          : "A matching product series is unavailable for this interval. The national index covers all commodities."}{" "}
        Illustrative amounts, not shop prices.
      </p>
      <div className="pick">
        {periods.map((n) => (
          <button
            key={n}
            aria-pressed={from === shift(to, -n)}
            disabled={!at(s, shift(to, -n))}
            onClick={() => start(shift(to, -n))}
          >
            {n === 1 ? "Previous month" : n === 12 ? "1 year" : n + " months"}
          </button>
        ))}
        <button
          onClick={(e) =>
            e.currentTarget.parentElement?.nextElementSibling
              ?.querySelector("select")
              ?.focus()
          }
        >
          Custom
        </button>
      </div>
      <div className="pair">
        <Dates s={s} value={from} set={start} label="Earlier WPI month" />
        <Dates s={s} value={to} set={end} label="Later WPI month" />
      </div>
      <label>
        Reference amount (₹)
        <input
          inputMode="decimal"
          value={amount}
          onChange={(e) => input(e.target.value)}
        />
      </label>
      {result ? (
        <>
          <div className="twins">
            {[from, to].map((d, j) => (
              <div key={d}>
                <span>{date("wpi", d)}</span>
                <Frame name={photo} />
                <strong key={from + to + amount}>
                  {money(j ? result.later : result.v)}
                </strong>
              </div>
            ))}
          </div>
          <div
            className="directionScale"
            role="group"
            aria-label="Direction of change"
          >
            {["↓ Decrease", "→ Unchanged", "↑ Increase"].map((d) => (
              <span key={d} data-current={d === result.direction}>
                {d}
              </span>
            ))}
          </div>
          <div
            className="explain costUpdate"
            role="status"
            key={from + to + amount}
          >
            <strong>
              {result.direction} · {pct(result.change)}
            </strong>
            <p>
              Using the {source ? "selected" : "general"} index, a{" "}
              {money(result.v)} reference purchase{" "}
              {result.change === 0
                ? "would cost the same."
                : "would cost " +
                  money(Math.abs(result.difference)) +
                  (result.change > 0 ? " more." : " less.")}
            </p>
          </div>
          <details>
            <summary>Source and calculation</summary>
            <p>
              Office of the Economic Adviser via MoSPI · Base {result.a.base}.
              We multiply your starting amount by {result.b.value} ÷{" "}
              {result.a.value}. The change is calculated from levels,
              independently of annual rates.
            </p>
            {source ? (
              <p>
                <a href={source}>OEA monthly workbook · {code}</a> · April 2023
                to November 2026.{" "}
                {provisional && "Includes provisional values."} Article and pack
                sizes vary.
              </p>
            ) : (
              [result.a, result.b].map((r) => (
                <p key={r.period}>
                  <a href={r.source}>{date("wpi", r.period)}</a> · {r.kind} ·{" "}
                  {r.classification ?? "Status unknown"} ·{" "}
                  {r.published?.slice(0, 10) ?? "Publication date unavailable"}
                </p>
              ))
            )}
          </details>
        </>
      ) : (
        <p role="alert">
          Enter a positive amount up to ₹1 billion and choose comparable months
          in chronological order.
        </p>
      )}
    </>
  );
}
function Simulator({ item }: { item: number }) {
  const base = examples[item],
    labels = parts[item];
  const [values, set] = useState(base),
    [active, select] = useState(-1);
  const total = simulate(base, values),
    money = rupees.format;
  function adjust(i: number, value: number, origin = values) {
    set(origin.map((x, j) => (j === i ? value : x)));
    select(i);
  }
  const cases = [
    ["Fuel becomes more expensive", item === 0 ? 1 : 3, 10],
    ["Raw material costs fall", 0, -10],
    ["Transportation becomes cheaper", 3, -5],
  ] as const;
  const diff = values[active] - base[active];
  return (
    <>
      <p className="explain">
        Hypothetical costs for {products[item][1].toLowerCase()}. These
        illustrative allocations are independent of published data and
        forecasts.
      </p>
      <div className="simCosts">
        {labels.map((label, i) => (
          <label key={label} data-edited={i === active}>
            {label} · ₹{values[i]} <small>Start ₹{base[i]}</small>
            <input
              type="range"
              min={0}
              max={100}
              value={values[i]}
              aria-label={label}
              aria-valuetext={money(values[i])}
              onChange={(e) => adjust(i, +e.target.value)}
            />
          </label>
        ))}
      </div>
      <Stats
        items={{
          "Original cost": money(total.original),
          "New cost": money(total.updated),
          Difference: money(total.difference) + " · " + pct(total.change),
        }}
      />
      {active >= 0 && (
        <p
          className="explain costUpdate"
          key={active + ":" + diff}
          role="status"
        >
          {labels[active]}{" "}
          {diff === 0
            ? "is back at its starting value."
            : (diff > 0 ? "raises" : "lowers") +
              " the cost by " +
              money(Math.abs(diff)) +
              " compared with its starting allocation, holding other inputs fixed."}
        </p>
      )}
      <small>Each scenario starts from the illustrative baseline.</small>
      <div className="pick">
        {cases.map(([name, i, d]) => (
          <button key={name} onClick={() => adjust(i, base[i] + d, base)}>
            {name} · {d > 0 ? "+" : ""}₹{d}
          </button>
        ))}
      </div>
      <button
        onClick={() => {
          set(base);
          select(-1);
        }}
      >
        Reset costs
      </button>
    </>
  );
}
function Wholesale({ s, x, cpi }: Props & { cpi: Book }) {
  const [item, pickItem] = useState(0),
    [i, set] = useState(0),
    [mode, change] = useState(0);
  function choose(next: number) {
    if (next !== item) {
      pickItem(next);
      set(0);
    }
  }
  return (
    <>
      <Panel
        image="dock"
        n={1}
        title="From raw materials to your shopping bag"
        copy="Ever wondered how your favourite biscuits reach a neighbourhood shop? Pick a product and follow its journey through six stages."
      >
        <Pick
          items={["Biscuits", "Cotton shirt", "Rice", "Shoes"]}
          i={item}
          set={choose}
        />
        <Trade key={item * 6 + i} index={item * 6 + i} />
        <progress aria-label="Supply chain stage" max={6} value={i + 1} />
        <div
          className="stageButtons"
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              const next = Math.max(
                0,
                Math.min(5, i + (e.key === "ArrowRight" ? 1 : -1)),
              );
              set(next);
              e.currentTarget.querySelectorAll("button")[next].focus();
            }
          }}
        >
          <Pick items={stages} i={i} set={set} />
        </div>
        <div className="routeNote">
          <button disabled={!i} onClick={() => set(i - 1)}>
            ← Previous
          </button>
          <small>
            {products[item][1]} · {i + 1}/6
          </small>
          <button disabled={i === 5} onClick={() => set(i + 1)}>
            Next →
          </button>
        </div>
      </Panel>
      <Panel
        image="plant"
        n={2}
        title="Why do wholesale prices change?"
        copy="Choose an everyday product, explore how wholesale prices have changed and experiment with the costs involved in producing it."
      >
        <Images label="Product" items={products} value={item} onPick={choose} />
        <Pick
          items={["Actual WPI comparison", "What-if cost simulator"]}
          i={mode}
          set={change}
        />
        <div className="costMode" hidden={mode !== 0}>
          <WpiHistory s={s} x={x} item={item} />
        </div>
        <div className="costMode" hidden={mode !== 1}>
          <Simulator key={item} item={item} />
        </div>
      </Panel>
      <Retail s={s} cpi={cpi} x={x} />{" "}
    </>
  );
}
const reasons = [
  ["truck", "Transportation"],
  ["retail", "Shop expenses"],
  ["supply", "Existing inventory"],
  ["basket", "Different baskets"],
] as const;
function Retail({ s, cpi, x }: Props & { cpi: Book }) {
  const [month, select] = useState(x.period),
    [amount, input] = useState("1000"),
    [why, set] = useState(0);
  const v = parse(amount, 0.01),
    { w, c, line } = annualPair(s, cpi, month);
  return (
    <Panel
      image="mandi"
      n={3}
      title="Why do wholesale and retail prices differ?"
      copy="Prices paid by businesses and households can change differently. Choose a month to see how the two compare."
    >
      <div className="pick">
        {[
          "Latest available",
          "Previous month",
          "6 months ago",
          "1 year ago",
        ].map((text, j) => {
          const d = shift(x.period, -[0, 1, 6, 12][j]);
          return (
            <button
              key={d}
              aria-pressed={month === d}
              onClick={() => select(d)}
            >
              {text}
            </button>
          );
        })}
      </div>
      <Dates label="Comparison month" s={s} value={month} set={select} />
      <label>
        Reference amount one year earlier (₹)
        <input
          inputMode="decimal"
          value={amount}
          onChange={(e) => input(e.target.value)}
        />
      </label>
      <div className="pick">
        {[100, 500, 1000, 5000].map((n) => (
          <button
            key={n}
            aria-pressed={v === n}
            onClick={() => input(String(n))}
          >
            ₹{show(n)}
          </button>
        ))}
        <button
          onClick={(e) =>
            e.currentTarget.parentElement?.previousElementSibling
              ?.querySelector("input")
              ?.select()
          }
        >
          Custom
        </button>
      </div>
      {!Number.isFinite(v) && (
        <p role="alert">Enter a positive reference amount up to ₹1 billion.</p>
      )}
      <div className="twoPrices">
        {[w, c].map((r, j) => {
          const illustration = annualExample(v, r),
            book = j ? cpi : s;
          return (
            <div key={book.code}>
              <Frame
                name={j ? "retail" : "supply"}
                alt={
                  j
                    ? "Rural grocery shop in South India"
                    : "Container freight station in Kolkata"
                }
              />
              <h3>{j ? "Household prices · CPI" : "Wholesale prices · WPI"}</h3>
              <p>
                {j
                  ? "Changes in the prices households pay for goods and services."
                  : "Changes in wholesale prices of goods."}
              </p>
              <small>
                {date(book.code, month)} ·{" "}
                {r === null
                  ? "No rate"
                  : book.rates[month] == null
                    ? "Calculated"
                    : "Published"}
              </small>
              <strong>
                {pct(r)} {r !== null && direction(r).slice(0, 1)}
              </strong>
              {illustration && (
                <p className="costUpdate" key={month + amount}>
                  {rupees.format(v)} → {rupees.format(illustration.total)}
                  <br />
                  Difference · {rupees.format(illustration.change)}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <div className="explain" role="status">
        <strong>What does this mean?</strong>
        <p>
          In {date("wpi", month)}, {priceWords("wholesale", w)}, while{" "}
          {priceWords("household", c)}. {line}
        </p>
      </div>
      <details>
        <summary>Why can these prices move differently? ↓</summary>
        <Images
          items={reasons}
          value={why}
          onPick={set}
          label="Possible reasons"
        />
        <p className="explain" role="status">
          One possibility ·{" "}
          {
            [
              "Moving products from warehouses to shops adds expenses.",
              "Retail prices can include wages, rent and a retailer’s margin.",
              "Selling stock purchased earlier can delay a change in shelf prices.",
              "CPI includes consumer services and uses different weights from WPI.",
            ][why]
          }{" "}
          The rates alone cannot establish the cause.
        </p>
      </details>
      <details>
        <summary>Sources and basket definitions</summary>
        <p>
          Each amount illustrates one year of change using that basket’s annual
          rate. WPI covers wholesale goods and CPI covers household consumption.
          Comparisons use full precision before display rounding.
        </p>
        {[s, cpi].map((book) => {
          const r = at(book, month);
          return r ? (
            <SeriesNote
              key={book.code}
              book={book}
              rows={[r]}
              label={book.code.toUpperCase() + " · " + date(book.code, month)}
            />
          ) : (
            <p key={book.code}>Unavailable</p>
          );
        })}
      </details>
    </Panel>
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
const sectorPhotos = [
  "fields",
  "mill",
  "build",
  "bank",
  "campus",
  "retail",
  "truck",
  "school",
] as const;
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
function Growth({ s, x }: Props) {
  const [i, set] = useState(0),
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
        image="fields"
        n={1}
        title="What makes India grow?"
        copy="Explore the work behind real GDP. Each part of the economy creates value through goods or services."
      >
        <Images
          label="Economic sectors"
          items={sectorPhotos.map((name, i) => [name, places[i]] as const)}
          value={i}
          onPick={set}
        />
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
        image="city"
        n={2}
        title="India’s journey through time"
        copy="Discover how India’s economy has grown over time. Choose two periods to compare the value of goods and services India produced after adjusting for inflation."
        aside={<Lessons />}
      >
        <Output s={s} />
      </Panel>
      <Panel
        image="campus"
        n={3}
        title="Where does India’s ₹100 come from?"
        copy="Split ₹100 of real gross value added (GVA) by sector. GDP also includes product taxes less subsidies. These are shares of GVA."
      >
        <Dates s={s} label="GVA quarter" value={period} set={select} />
        <details>
          <summary>GVA source and method</summary>
          <p>
            Calculated · {date("gdp", period)} · Each sector’s constant-price
            gross value added divided by the combined sector total, multiplied
            by ₹100. See{" "}
            <a href="https://api.mospi.gov.in/api/nas/getNASData?base_year=2022-23&series=Current&frequency_code=Quarterly&indicator_code=1&limit=100&page=1&Format=JSON">
              MoSPI National Accounts · sector tables
            </a>
            . The first page may not include older quarters.
          </p>
        </details>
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
const guide = [
  [
    "Choose a period type",
    "Compare three-month periods or complete financial years.",
  ],
  ["Choose where to start", "Select the earlier period you want to explore."],
  ["Choose where to finish", "Select the later period for comparison."],
  [
    "Read the blocks",
    "A longer bar represents greater economic output at constant prices.",
  ],
  [
    "Understand the result",
    "This shows how much India’s real economic output changed between your selected periods.",
  ],
];
function Lessons() {
  return (
    <div className="lessons">
      <details name="gdp-lesson">
        <summary>What is Real GDP?</summary>
        <p>
          Real GDP measures the value of goods and services produced in India
          after adjusting for price changes. At the same reference price, making
          110 cars instead of 100 increases output by 10%.
        </p>
      </details>
      <details name="gdp-lesson">
        <summary>What is a quarter?</summary>
        <p>A quarter is three months. India’s financial year has four.</p>
        <div className="quarters">
          {["Apr–Jun", "Jul–Sep", "Oct–Dec", "Jan–Mar"].map((t, i) => (
            <span key={t}>
              Q{i + 1} · {t}
            </span>
          ))}
        </div>
      </details>
      <details name="gdp-lesson">
        <summary>What is a financial year?</summary>
        <p>
          India’s financial year runs from 1 April to 31 March of the following
          year. FY2024–25 covers April 2024 to March 2025.
        </p>
      </details>
    </div>
  );
}
function Output({ s }: { s: Book }) {
  const [year, choose] = useState(0);
  const [guideState, send] = useReducer(
    (state: TourState, action: TourAction) => tourReducer(state, action, 5),
    { open: false, step: 0 },
  );
  const { open, step } = guideState;
  const [seen, mark] = useState(false);
  const button = useRef<HTMLButtonElement>(null),
    dialog = useRef<HTMLDivElement>(null);
  const rows = year ? fiscal(s) : s.history;
  const [dates, change] = useState<Record<number, string[]>>({});
  const [a, b] = dates[year] ?? [rows[0]?.period, rows.at(-1)?.period];
  function set(from: string, to: string) {
    change({ ...dates, [year]: [from, to] });
  }
  const x = rows.find((r) => r.period === a),
    y = rows.find((r) => r.period === b),
    label = (r: Reading) => yearLabel(r, !!year);
  const pair = x && y ? outputPair(x, y, !!year) : null;
  const valid = !!pair && !!x && !!y;
  const options = rows.map((r) => (
    <option key={r.period} value={r.period}>
      {year ? label(r) : fy(r.period) + " · " + label(r)}
    </option>
  ));
  function close() {
    send({ type: "close" });
    button.current?.focus({ preventScroll: true });
    button.current?.scrollIntoView({ block: "nearest" });
  }
  useEffect(() => {
    if (!open) return;
    const card = dialog.current;
    if (!card) return;
    card.focus({ preventScroll: true });
    const host = card.closest(".studio");
    const target = host?.querySelector<HTMLElement>('[data-highlight="true"]');
    const bounds = target?.getBoundingClientRect(),
      panel = card.getBoundingClientRect();
    const nav =
      document.querySelector(".atlas .econTabs")?.getBoundingClientRect()
        .height ?? 0;
    if (bounds && (bounds.top < nav + 12 || bounds.bottom > panel.top - 14)) {
      const space = panel.top - nav - 24;
      window.scrollBy({
        top: bounds.top - nav - 12 - Math.max(0, (space - bounds.height) / 2),
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    }
  }, [open, step, year, valid]);
  useEffect(() => {
    if (!open) return;
    function keyboard(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
      if (
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLInputElement
      )
        return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        if (e.key === "ArrowRight" && step === 4) close();
        else if (e.key === "ArrowLeft" || valid || step < 2)
          send({ type: e.key === "ArrowLeft" ? "back" : "next" });
      }
    }
    document.addEventListener("keydown", keyboard);
    return () => document.removeEventListener("keydown", keyboard);
  }, [open, step, valid]);
  return (
    <>
      <button
        className="startTour"
        ref={button}
        aria-expanded={open}
        onClick={() => {
          mark(true);
          send({ type: "start" });
        }}
      >
        <span aria-hidden="true">ⓘ </span>
        {seen ? "Replay · " : ""}How does this work?
      </button>
      <div data-highlight={open && step === 0}>
        <Pick items={["Quarterly", "Financial years"]} i={year} set={choose} />
      </div>
      {rows.length < 2 ? (
        <p role="alert">
          Two complete periods are needed. Choose quarterly data or see the{" "}
          <Link href="/intelligence/history">archive</Link>.
        </p>
      ) : (
        <>
          <div className="pair">
            <label data-highlight={open && step === 1}>
              From
              <select value={a} onChange={(e) => set(e.target.value, b)}>
                {options}
              </select>
            </label>
            <label data-highlight={open && step === 2}>
              To
              <select value={b} onChange={(e) => set(a, e.target.value)}>
                {options}
              </select>
            </label>
          </div>
          {x && y && pair ? (
            <>
              <div data-highlight={open && step === 3} className="realBars">
                {[x, y].map((r, j) => (
                  <div key={r.period}>
                    <div className="barLabel">
                      <b>{label(r)}</b> <span>{lakh(r.value)}</span>
                    </div>
                    <div
                      className="bar"
                      style={{ width: pair.widths[j] + "%" }}
                    />
                  </div>
                ))}
                <small>
                  Longer bars represent greater inflation-adjusted economic
                  output.
                </small>
              </div>
              <div data-highlight={open && step === 4}>
                <Stats
                  items={{
                    "Earlier ₹ crore": show(x.value),
                    "Later ₹ crore": show(y.value),
                    "Calculated change": pct(pair.change),
                  }}
                />
              </div>
              <div className="explain" key={a + b} role="status">
                <strong>What does this mean?</strong>
                <p>
                  {pair.difference === 0
                    ? "Real output was unchanged."
                    : "India produced approximately " +
                      lakh(Math.abs(pair.difference)) +
                      (pair.difference > 0 ? " more" : " less") +
                      " in " +
                      label(y) +
                      " than in " +
                      label(x) +
                      "."}{" "}
                  {pct(Math.abs(pair.change))}{" "}
                  {pair.change === 0
                    ? "change"
                    : pair.change > 0
                      ? "growth"
                      : "decline"}{" "}
                  over {pair.duration}, after adjusting for inflation.
                </p>
                <p>
                  For every ₹100 of real output in the earlier period, India
                  produced approximately {rupees.format(pair.per100)} in the
                  later period.
                </p>
                {pair.seasonal && (
                  <p>
                    These quarters cover different seasons, which can influence
                    the comparison.
                  </p>
                )}
              </div>
              <details>
                <summary>Exact values and comparison method</summary>
                <p>
                  {x.value.toLocaleString("en-IN", {
                    maximumFractionDigits: 12,
                  })}{" "}
                  →{" "}
                  {y.value.toLocaleString("en-IN", {
                    maximumFractionDigits: 12,
                  })}{" "}
                  crore rupees · Base {x.base}.{" "}
                  {year
                    ? "Each financial year sums four complete quarters."
                    : "The levels are for individual quarters."}
                </p>
              </details>
              <details>
                <summary>Why is this different from the homepage?</summary>
                <p>
                  The homepage prioritises the latest published year-on-year GDP
                  growth. Here the change covers your selected interval.
                  Adjacent quarters show quarter-on-quarter change. Matching
                  quarters a year apart show annual change. Other intervals show
                  cumulative change. Rounding and publication methods can affect
                  calculated rates.
                </p>
              </details>
            </>
          ) : (
            <p role="alert">
              Choose comparable periods with the earlier one first.{" "}
              <button onClick={() => set(rows[0].period, rows.at(-1)!.period)}>
                Compare {label(rows[0])} to {label(rows.at(-1)!)}
              </button>
            </p>
          )}
        </>
      )}
      {open && (
        <div
          className="guideCard"
          role="dialog"
          tabIndex={-1}
          aria-label="GDP walkthrough"
          ref={dialog}
        >
          <div aria-live="polite">
            <strong>
              {step + 1} of 5 · {guide[step][0]}
            </strong>
            <p>{guide[step][1]}</p>
            {!valid && <p>Choose a valid pair before reading the results.</p>}
          </div>
          <div className="pick">
            <button disabled={!step} onClick={() => send({ type: "back" })}>
              Previous
            </button>
            <button
              disabled={step >= 2 && !valid}
              onClick={() => (step === 4 ? close() : send({ type: "next" }))}
            >
              {step === 4 ? "Finish" : "Next"}
            </button>
            <button onClick={close}>Skip</button>
          </div>
        </div>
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
            <Inspect s={s} x={x} />
            <SeriesNote
              book={s}
              rows={[x]}
              label="Headline source and revision history"
            />
            {k !== "iip" && <Credits />}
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
