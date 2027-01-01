"use client";
import { Trade } from "./journey";
import { travel } from "./window";
import { SeriesNote } from "./references";
import { wholesale } from "./wholesale";
import {
  type FocusEvent,
  type PointerEvent,
  useRef,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Landscape, ViewCredits, type View } from "./landscape";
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
import "./compact.css";
import {
  examples,
  parts,
  simulate,
  latestPair,
  annualPair,
  annualExample,
  direction,
  fiscal,
  outputPair,
  yearLabel,
  lakh,
} from "./learning";
import {
  successive,
  pairs,
  exactStart,
  sharedMonths,
  ranked,
  arc,
} from "./explore";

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
  scene,
  aside,
  title,
  copy,
  children,
}: {
  n: number;
  image?: Photo;
  scene?: View;
  aside?: ReactNode;
  title: string;
  copy: string;
  children: ReactNode;
}) {
  return (
    <section className={image || scene ? "chapter cinema" : "chapter"}>
      {scene &&
        (n === 1 ? (
          <Landscape hero name={scene} />
        ) : (
          <Nearby>
            <Landscape name={scene} />
          </Nearby>
        ))}
      {image &&
        (n === 1 ? (
          <Frame backdrop name={image} hero />
        ) : (
          <Nearby>
            <Frame backdrop name={image} />
          </Nearby>
        ))}
      <div className={image || scene ? "caption" : undefined}>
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
  ["packet", "Biscuit packet"],
  ["shirt", "Cotton shirt"],
  ["riceBags", "Rice bag"],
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
function MoneyChoice({
  amount,
  set,
}: {
  amount: string;
  set: (v: string) => void;
}) {
  const [custom, toggle] = useState(false);
  return (
    <div className="moneyChoice">
      <div className="pick" role="group" aria-label="Reference amount">
        {[100, 500, 1000, 5000].map((v) => (
          <button
            key={v}
            aria-pressed={!custom && amount === String(v)}
            onClick={() => {
              toggle(false);
              set(String(v));
            }}
          >
            ₹{show(v)}
          </button>
        ))}
        <button aria-pressed={custom} onClick={() => toggle(true)}>
          Custom
        </button>
      </div>
      {custom && (
        <label>
          Reference amount (₹)
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => set(e.target.value)}
          />
        </label>
      )}
    </div>
  );
}
function Navigate({
  rows,
  code,
  value,
  set,
}: {
  rows: Reading[];
  code: Code;
  value: string;
  set: (s: string) => void;
}) {
  const i = rows.findIndex((r) => r.period === value);
  return (
    <div className="monthNav">
      <button
        aria-label="Previous period"
        disabled={i < 1}
        onClick={() => set(rows[i - 1].period)}
      >
        ‹
      </button>
      <select
        aria-label={code === "gdp" ? "GVA quarter" : "Comparison month"}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {rows.map((r) => (
          <option value={r.period} key={r.period}>
            {date(code, r.period)}
          </option>
        ))}
      </select>
      <button
        aria-label="Next period"
        disabled={i < 0 || i === rows.length - 1}
        onClick={() => set(rows[i + 1].period)}
      >
        ›
      </button>
    </div>
  );
}
const periods = [1, 3, 6, 12];
function WpiHistory({ s, x, item }: Props & { item: number }) {
  const [from, start] = useState(latestPair(s, x)),
    [to, end] = useState(x.period),
    [amount, input] = useState("500"),
    [custom, toggle] = useState(false);
  const left = useMemo(() => pairs(s.history), [s]),
    right = successive(s.history, from);
  const { result, title, source, code, provisional } = wholesale(
      s,
      item,
      from,
      to,
      amount,
    ),
    money = rupees.format;
  const current = right.findIndex((r) => r.period === to);
  if (!left.length) return <p>Two comparable monthly readings are needed.</p>;
  return (
    <>
      <div
        className="pick duration"
        role="group"
        aria-label="Comparison period"
      >
        {periods.map((n) => {
          const d = exactStart(s, x, n);
          return (
            <button
              key={n}
              aria-label={
                n === 12 ? "1 year" : n + " month" + (n === 1 ? "" : "s")
              }
              disabled={!d}
              aria-pressed={!custom && d === from && to === x.period}
              onClick={() => {
                if (d) {
                  start(d);
                  end(x.period);
                  toggle(false);
                }
              }}
            >
              {n === 12 ? "1Y" : n + "M"}
            </button>
          );
        })}
        <button
          aria-label="Custom dates"
          aria-pressed={custom}
          onClick={() => toggle(true)}
        >
          Custom
        </button>
      </div>
      {custom && (
        <div className="pair">
          <Dates
            label="Earlier WPI month"
            s={{ ...s, history: left }}
            value={from}
            set={(d) => {
              start(d);
              const available = successive(s.history, d);
              if (!available.some((o) => o.period === to))
                end(available.at(-1)!.period);
            }}
          />
          <Dates
            label="Later WPI month"
            value={to}
            s={{ ...s, history: right }}
            set={end}
          />
        </div>
      )}
      <MoneyChoice amount={amount} set={input} />
      {result ? (
        <>
          <div className="numeric" aria-live="polite">
            <div>
              <small>{date("wpi", from)}</small>
              <strong>{money(result.v)}</strong>
              <small>Earlier amount</small>
            </div>
            <div>
              <small>Change</small>
              <b>
                {direction(result.change)[0]} {pct(Math.abs(result.change))}
              </b>
              <span aria-hidden>⟶</span>
            </div>
            <div>
              <small>{date("wpi", to)}</small>
              <strong
                className="riseIn"
                key={[item, amount, from, to].join("/")}
              >
                {money(result.later)}
              </strong>
              <small>Equivalent</small>
            </div>
            <p>
              {result.change === 0
                ? "The equivalent cost remained unchanged."
                : money(Math.abs(result.difference)) +
                  (result.change > 0 ? " more" : " less") +
                  " for an equivalent purchase."}
            </p>
          </div>
          <label className="slideDate">
            {right.length < 2
              ? "Choose a longer period to slide"
              : "Later month · " + date("wpi", to)}
            <input
              type="range"
              min={0}
              max={right.length - 1}
              disabled={right.length < 2}
              value={current}
              aria-valuetext={date("wpi", to)}
              onChange={(e) => {
                toggle(true);
                end(right[+e.target.value].period);
              }}
            />
          </label>
          <small>
            {title} · {source ? "Published WPI" : "Product series unavailable"}{" "}
            · Illustrative amounts, not shop prices.
          </small>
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
          Enter a positive amount up to ₹1 billion for a comparable pair.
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
        title="How have wholesale prices changed?"
        copy="Choose a product and discover how its wholesale price index has changed over time."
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
function Retail({ s, cpi }: { s: Book; cpi: Book; x: Reading }) {
  const rows = useMemo(() => sharedMonths(s, cpi), [s, cpi]);
  const [month, select] = useState(rows.at(-1)?.period ?? ""),
    [amount, input] = useState("1000");
  const v = parse(amount, 0.01),
    { w, c, line } = annualPair(s, cpi, month);
  return (
    <Panel
      image="mandi"
      n={3}
      title="Why doesn't your grocery bill rise at the same rate?"
      copy="Discover how wholesale prices and household prices can change differently."
    >
      {w === null || c === null ? (
        <p>No common annual comparison is available.</p>
      ) : (
        <>
          <Navigate code="wpi" rows={rows} value={month} set={select} />
          <MoneyChoice amount={amount} set={input} />
          {!Number.isFinite(v) && (
            <p role="alert">Enter a positive amount up to ₹1 billion.</p>
          )}
          <div className="twoPrices">
            {[w, c].map((r, i) => {
              const example = annualExample(v, r),
                book = i ? cpi : s;
              return (
                <div key={book.code}>
                  <h3>{i ? "Household prices" : "Wholesale prices"}</h3>
                  <Frame
                    name={i ? "retail" : "grains"}
                    alt={
                      i ? "Grocery store in South India" : "Grain sold in bulk"
                    }
                  />
                  <strong>
                    {direction(r)[0]} {pct(r)}
                  </strong>
                  {example && (
                    <p>
                      {rupees.format(v)} → {rupees.format(example.total)}
                    </p>
                  )}
                  <small>
                    {book.code.toUpperCase()} ·{" "}
                    {book.rates[month] == null ? "Calculated" : "Published"}
                  </small>
                </div>
              );
            })}
          </div>
          <strong role="status">{line}</strong>
          <small>Illustrative annual changes for two different baskets.</small>
          <details>
            <summary>Why can these prices move differently? ↓</summary>
            <div className="reasons">
              {[
                ["Transportation", "Delivery costs can affect shelf prices."],
                [
                  "Existing stock",
                  "Shops may sell stock bought at earlier prices.",
                ],
                [
                  "Profit margins",
                  "Businesses may absorb some cost increases.",
                ],
                [
                  "Different baskets",
                  "CPI includes services and weights products differently.",
                ],
              ].map(([label, text]) => (
                <p key={label}>
                  <b>{label}</b>
                  <br />
                  {text}
                </p>
              ))}
            </div>
            <small>
              Possible explanations only. The gap does not measure profit.
            </small>
          </details>
          <details>
            <summary>Sources and calculations ↓</summary>
            <p>
              WPI − CPI = {show(w - c, 4)} percentage points. Each example
              multiplies the earlier budget by one plus the annual rate divided
              by 100.
            </p>
            {[s, cpi].map((book) => (
              <SeriesNote
                key={book.code}
                book={book}
                label={book.code.toUpperCase() + " · " + date(book.code, month)}
                rows={[at(book, shift(month, -12)), at(book, month)].filter(
                  (r): r is Reading => !!r,
                )}
              />
            ))}
          </details>
        </>
      )}
    </Panel>
  );
}
const city = ["Manufacturing", "Mining", "Electricity"];
const industrialCards = ["machines", "mine", "utility"] as const;
const processSteps = [
  [
    "steel",
    "Turning ore into steel",
    "Iron ore is processed into steel and rolled into sheets.",
  ],
  [
    "body",
    "Shaping the car body",
    "Presses shape steel sheets before machines weld the body together.",
  ],
  ["tyres", "Making tyres", "Rubber is shaped and cured into durable tyres."],
  [
    "battery",
    "Building the battery",
    "Cells are assembled into a battery to store electrical energy.",
  ],
  [
    "assembly",
    "Assembling the car",
    "Workers and robots fit individual components into the vehicle.",
  ],
  [
    "power",
    "Powering the line",
    "Electricity runs machinery throughout production, from the first press to final assembly.",
  ],
] as const;
function Industry({ s, x }: Props) {
  const [i, set] = useState(0),
    [stage, go] = useState(0);
  const available = s.history.filter((o) => Number.isFinite(rate(s, o)));
  const [month, select] = useState(available.at(-1)?.period ?? x.period);
  const year = month.slice(0, 4),
    sorted = ranked(s, year),
    current = at(s, month),
    value = rate(s, current);
  const summary = (r?: Reading) =>
    r
      ? date("iip", r.period).slice(0, 3) + " · " + pct(rate(s, r))
      : "Unavailable";
  const [photo, title, copy] = processSteps[stage];
  return (
    <>
      <Panel
        scene="plant"
        n={1}
        title="Inside India’s industrial engine"
        copy="IIP measures changes in industrial production. Explore the three sectors that keep India’s industries running."
      >
        <div className="industryTiles">
          {industrialCards.map((name, j) => (
            <button key={name} aria-pressed={i === j} onClick={() => set(j)}>
              <Landscape kind="tile" name={name} />
              {city[j]}
            </button>
          ))}
        </div>
        <p className="explanation" role="status">
          {
            [
              "Factories turn materials into goods such as cars, medicines and textiles.",
              "Mines supply raw materials such as iron ore for the steel in your car.",
              "Power plants generate electricity to run equipment such as factory looms.",
            ][i]
          }
        </p>
        <small>
          MoSPI classifications · Only overall IIP readings are available here.
        </small>
      </Panel>
      <Panel
        scene="industrial"
        n={2}
        title="When did India’s industries grow fastest?"
        copy="Choose a year to compare industrial production with the same months a year earlier."
      >
        {available.length ? (
          <>
            <label className="calendarYear">
              Calendar year
              <select
                value={year}
                onChange={(e) =>
                  select(
                    available
                      .filter((o) => o.period.startsWith(e.target.value))
                      .at(-1)!.period,
                  )
                }
              >
                {[...new Set(available.map((o) => o.period.slice(0, 4)))].map(
                  (y) => (
                    <option key={y}>{y}</option>
                  ),
                )}
              </select>
            </label>
            <div className="months calendarGrid">
              {Array.from({ length: 12 }, (_, j) => {
                const d = shift(year + "-01-01", j),
                  v = rate(s, at(s, d));
                return (
                  <button
                    key={d}
                    aria-pressed={month === d}
                    disabled={v == null}
                    data-sign={v == null ? undefined : Math.sign(v)}
                    onClick={() => select(d)}
                  >
                    {date("iip", d).slice(0, 3)}{" "}
                    <b>{v == null ? "—" : direction(v)[0] + " " + pct(v)}</b>
                  </button>
                );
              })}
            </div>
            <p role="status">
              {value != null &&
                "India’s industrial output " +
                  (value === 0
                    ? "was unchanged"
                    : (value > 0 ? "grew " : "fell ") + pct(Math.abs(value))) +
                  " compared with " +
                  date("iip", shift(month, -12)) +
                  "."}
            </p>
            <div className="extremes">
              {[current, sorted[0], sorted.at(-1)].map((r, j) => (
                <div key={j}>
                  <small>{["Selected", "Strongest", "Weakest"][j]}</small>
                  <b>{summary(r)}</b>
                </div>
              ))}
            </div>
            {current && (
              <SeriesNote
                book={s}
                rows={[current]}
                label="Source · MoSPI IIP ↓"
                method="Strongest and weakest use available annual growth rates in the selected year. A dash means no comparable reading."
              />
            )}
          </>
        ) : (
          <p>No annual comparisons available.</p>
        )}
      </Panel>
      <Panel
        scene="auto"
        n={3}
        title="How is a car made?"
        copy="Follow six industrial stages and discover how different industries work together to build a car."
      >
        <Nearby>
          <Landscape kind="process" name={photo} />
        </Nearby>
        <div
          className="pick steps"
          onKeyDown={(e) => {
            if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
              e.preventDefault();
              const next = (stage + (e.key === "ArrowLeft" ? 5 : 1)) % 6;
              go(next);
              e.currentTarget.querySelectorAll("button")[next].focus();
            }
          }}
        >
          {processSteps.map(([key], j) => (
            <button aria-pressed={stage === j} onClick={() => go(j)} key={key}>
              {key[0].toUpperCase() + key.slice(1)}
            </button>
          ))}
        </div>
        <div className="explanation" role="status">
          <b>
            0{stage + 1}/06 · {title}
          </b>
          <p>{copy}</p>
        </div>
        <div className="pick">
          <button disabled={!stage} onClick={() => go(stage - 1)}>
            ‹ Previous
          </button>
          <button disabled={stage === 5} onClick={() => go(stage + 1)}>
            Next ›
          </button>
        </div>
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
const examplesText = [
  "Farmers produce food and agricultural materials.",
  "Factories transform raw materials into finished goods.",
  "Buildings, roads and bridges create infrastructure.",
  "Banks provide financial services and enable lending.",
  "Technology companies deliver software and digital services.",
  "Retailers connect producers with consumers.",
  "Transport networks move goods and people.",
  "Schools, hospitals and public institutions provide essential services.",
];
function usePreview() {
  const [locked, commit] = useState(0),
    [preview, set] = useState<number | null>(null);
  const active = preview ?? locked;
  return {
    active,
    container: {
      onPointerLeave: () => set(null),
      onBlur: (e: FocusEvent<HTMLElement>) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set(null);
      },
    },
    bind: (j: number) => ({
      "aria-pressed": locked === j,
      "data-active": active === j,
      onPointerEnter: (e: PointerEvent<Element>) => {
        if (e.pointerType === "mouse") set(j);
      },
      onFocus: () => set(j),
      onClick: () => {
        commit(j);
        set(null);
      },
    }),
  };
}
function Growth({ s, x }: Props) {
  const cards = usePreview();
  return (
    <>
      <Panel
        n={1}
        scene={sectorPhotos[cards.active]}
        title="What makes India grow?"
        copy="Explore everyday examples of how people create goods and services across India."
      >
        <div className="sectorTiles" {...cards.container}>
          {sectorPhotos.map((name, j) => (
            <button key={name} {...cards.bind(j)}>
              <Landscape kind="tile" name={name} />
              {places[j]}
            </button>
          ))}
        </div>
        <div className="explanation" role="status">
          <p className="riseIn" key={cards.active}>
            {examplesText[cards.active]}
          </p>
        </div>
      </Panel>
      <Panel
        n={2}
        image="city"
        title="India’s journey through time"
        copy="Compare India’s economic output across two periods, adjusted for inflation."
      >
        <Output s={s} />
      </Panel>
      <Shares s={s} x={x} />
    </>
  );
}
const scenes: Record<string, View> = {
  agriculture: "fields",
  manufacturing: "mill",
  financial: "city",
  mining: "mine",
  electricity: "utility",
  public: "school",
  trade: "truck",
  construction: "build",
};
const colors = [
  "#467959",
  "#ca663a",
  "#7771c7",
  "#4981ac",
  "#b58816",
  "#ba5665",
  "#39878a",
  "#996e4e",
];
function Shares({ s, x }: Props) {
  const [period, select] = useState(x.period),
    focus = usePreview();
  const rows = s.sectors?.filter((r) => r.period === period) ?? [],
    total = rows.find((r) => r.name === "total");
  const data = breakdown(rows),
    p = data[focus.active];
  return (
    <Panel
      n={3}
      scene={scenes[p?.name] ?? "city"}
      title="Where does India’s ₹100 come from?"
      copy="Imagine India’s economic value added as ₹100. Discover how much each sector contributes."
    >
      <Navigate rows={s.history} code="gdp" value={period} set={select} />
      {p && total ? (
        <>
          <div className="shares" {...focus.container}>
            <div className="gvaRing">
              <svg
                viewBox="0 0 200 200"
                role="group"
                aria-label="Real GVA shares"
              >
                {data.map((r, j) => (
                  <path
                    key={r.name}
                    fill="none"
                    stroke={colors[j]}
                    strokeWidth={j === focus.active ? 36 : 28}
                    d={arc(
                      data.slice(0, j).reduce((v, r) => v + r.share, 0),
                      r.share,
                    )}
                    role="button"
                    tabIndex={0}
                    aria-label={groups[r.name] + " " + pct(r.share)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        focus.bind(j).onClick();
                      }
                    }}
                    {...focus.bind(j)}
                  />
                ))}
              </svg>
              <strong className="riseIn" key={p.name + period}>
                ₹{p.share.toFixed(2)}
              </strong>
            </div>
            <div>
              {data.map((r, j) => (
                <button key={r.name} {...focus.bind(j)}>
                  <i style={{ background: colors[j] }} />
                  {groups[r.name]}
                  <b>₹{r.share.toFixed(2)}</b>
                </button>
              ))}
            </div>
          </div>
          <p role="status" className="explanation">
            {groups[p.name]} contributed ₹{p.share.toFixed(2)} of every ₹100 of
            India’s real GVA.
          </p>
        </>
      ) : (
        <p>Complete sector data unavailable for this quarter.</p>
      )}
      <details>
        <summary>What is GVA? ↓</summary>
        <p>
          Gross Value Added measures the value created by producers after
          subtracting the cost of inputs. GDP also includes product taxes less
          subsidies.
        </p>
      </details>
      <details>
        <summary>Source and calculation ↓</summary>
        <p>
          {date("gdp", period)} · Base {at(s, period)?.base} ·{" "}
          <a href="https://api.mospi.gov.in/api/nas/getNASData?base_year=2022-23&series=Current&frequency_code=Quarterly&indicator_code=1&limit=100&page=1&Format=JSON">
            MoSPI National Accounts · sector tables
          </a>{" "}
          (older quarters may require another page).
        </p>
        {total && (
          <p>
            Total real GVA ₹{total.value} crore. Sector GVA ÷ total GVA × 100.
            Individually rounded shares may differ from ₹100 in total.
          </p>
        )}
        {data.map((r) => (
          <p key={r.name}>
            {groups[r.name]} · ₹{r.value} crore · {r.share}%
          </p>
        ))}
      </details>
    </Panel>
  );
}
const instructions = [
  [
    "Real GDP",
    "The value of final goods and services produced after adjusting for inflation.",
  ],
  [
    "Choose a period",
    "A quarter covers three months. India’s financial year runs from April to March.",
  ],
  [
    "Compare",
    "Select two periods to discover how much economic output changed.",
  ],
];
function Tutorial() {
  const [step, set] = useState(-1),
    button = useRef<HTMLButtonElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        ref={button}
        aria-haspopup="dialog"
        onClick={() => {
          set(0);
          dialog.current?.showModal();
        }}
      >
        ⓘ How it works
      </button>
      <dialog
        className="miniGuide"
        ref={dialog}
        aria-label="How it works"
        onClose={() => {
          set(-1);
          button.current?.focus({ preventScroll: true });
        }}
      >
        {step >= 0 && (
          <>
            <div role="status">
              <b>
                {step + 1}/3 · {instructions[step][0]}
              </b>
              <p>{instructions[step][1]}</p>
            </div>
            <div className="pick">
              <button disabled={!step} onClick={() => set(step - 1)}>
                Previous
              </button>
              <button onClick={() => set((step + 1) % 3)}>
                {step === 2 ? "Replay" : "Next"}
              </button>
              <button onClick={() => dialog.current?.close()}>Close</button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
function Output({ s }: { s: Book }) {
  const [year, choose] = useState(0),
    [dates, change] = useState<Record<number, string[]>>({});
  const rows = year ? fiscal(s) : s.history,
    starts = pairs(rows);
  const [a, b] = dates[year] ?? [starts[0]?.period, rows.at(-1)?.period];
  const x = starts.find((r) => r.period === a),
    ends = successive(rows, a),
    y = ends.find((r) => r.period === b) ?? ends.at(-1);
  const pair = x && y ? outputPair(x, y, !!year) : null;
  const label = (r: Reading) => yearLabel(r, !!year);
  const controls = (
    <div className="pick outputMode">
      <button aria-pressed={!year} onClick={() => choose(0)}>
        Quarterly
      </button>
      <button aria-pressed={!!year} onClick={() => choose(1)}>
        Financial years
      </button>
      <Tutorial />
    </div>
  );
  if (!x || !y || !pair)
    return (
      <>
        {controls}
        <p>Two complete, comparable periods are needed.</p>
      </>
    );
  const measure =
    shift(a, 12) === y.period
      ? year
        ? "financial-year"
        : "year-on-year"
      : shift(a, 3) === y.period
        ? "quarter-on-quarter"
        : "total";
  const amount = pair.difference;
  return (
    <>
      {controls}
      <div className="pair">
        {[x, y].map((r, i) => (
          <label key={i}>
            {i ? "To" : "From"}
            <span className="shortPeriod">
              {label(r)} ▾
              <select
                aria-label={i ? "To" : "From"}
                value={r.period}
                onChange={(e) =>
                  change({
                    ...dates,
                    [year]: i
                      ? [a, e.target.value]
                      : [e.target.value, y.period],
                  })
                }
              >
                {(i ? ends : starts).map((o) => (
                  <option key={o.period} value={o.period}>
                    {year ? label(o) : fy(o.period) + " · " + label(o)}
                  </option>
                ))}
              </select>
            </span>
          </label>
        ))}
      </div>
      {[x, y].map((r, i) => (
        <div className="thinBar" key={i}>
          <b>{label(r)}</b>
          <strong>{lakh(r.value)}</strong>
          <div>
            <span style={{ width: pair.widths[i] + "%" }} />
          </div>
        </div>
      ))}
      <div role="status" className="growthResult">
        <strong>
          {direction(amount)[0]} {pct(Math.abs(pair.change))} {measure}{" "}
          {amount > 0 ? "growth" : amount < 0 ? "decline" : "change"}
        </strong>
        <p>
          {amount
            ? "India produced approximately " +
              lakh(Math.abs(amount)) +
              (amount > 0 ? " more" : " less") +
              " in the later " +
              (year ? "financial year." : "quarter.")
            : "Output was unchanged."}
        </p>
        {pair.seasonal && (
          <small>Different quarters may reflect seasonal differences.</small>
        )}
      </div>
      <SeriesNote
        book={s}
        label="View calculation and source ↓"
        rows={
          year
            ? [x, y].flatMap((r) =>
                [0, 3, 6, 9].map((n) => at(s, shift(r.period, n))!),
              )
            : [x, y]
        }
        method={
          label(x) +
          " ₹" +
          x.value +
          " crore to " +
          label(y) +
          " ₹" +
          y.value +
          " crore · Constant prices, base " +
          x.base +
          ". Difference ₹" +
          amount +
          " crore over " +
          pair.duration +
          ". (Later ÷ earlier − 1) × 100 = " +
          pair.change +
          "%. Financial years sum four quarters. The homepage prioritises the latest published annual growth. This comparison covers your selected interval. Rounding and publication methods may differ."
        }
      />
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
            {(k === "gdp" || k === "iip") && <ViewCredits />}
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
