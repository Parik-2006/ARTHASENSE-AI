"use client";
import { VintageView } from "./vintage-view";
import { indiaStamp } from "@/lib/presentation";
import { type Data, type Obs, download, ratio, fmt, fy, shift } from "./math";
import { Plot, Box, Table, Select, useChoice, Links } from "./ui";

function revisions(items: Obs[]) {
  const seen = new Map<string, Obs>();
  return items.map((o) => {
    const key = o.series + "/" + o.period;
    const prev = seen.get(key);
    seen.set(key, o);
    return {
      ...o,
      difference: prev ? o.value - prev.value : null,
      revision_pct: prev ? ratio(o.value, prev.value) : null,
    };
  });
}

export function Archive({ archive, code }: Data) {
  const { history: h, snapshot, sectors } = archive,
    rev = revisions(archive.revisions);
  const current = h.filter((r) => r.kind === "official current");
  const first = h[0],
    last = h[h.length - 1];
  const periods = new Set(h.map((o) => o.period));
  const gaps = [];
  for (
    let d = first.period;
    d < last.period;
    d = shift(d, code === "gdp" ? 3 : 1)
  )
    if (!periods.has(d)) gaps.push(d);
  const save = (name: string, rows: Obs[]) =>
    download(
      code + "-" + name + "-" + snapshot,
      rows.map((r) => ({
        ...r,
        indicator: r.series.includes(".gva.") ? "gva" : code,
        snapshot,
        publisher: code === "wpi" ? "OEA via MoSPI" : "MoSPI",
        transformation: r.divisor ? "original / divisor" : "identity",
      })),
    );
  return (
    <>
      <Box title={code.toUpperCase() + " · Historical data"}>
        <p>
          {first.period} to {last.period} · {last.frequency} · {last.unit} ·
          base {last.base} · {h.length} compatible periods. Missing within this
          span · {gaps.join(", ") || "none"}.
        </p>
        <p>
          {first.divisor
            ? "Before April 2023, derived levels divide the 2011–12 index by " +
              first.divisor +
              ". Original weights and coverage differ."
            : code === "cpi"
              ? "The compatible history includes the official 2024-base back series."
              : "Current and complete compatible history cover the same quarters."}
        </p>
        <div className="controls">
          <button onClick={() => save("current", current)}>
            Current official CSV ({current.length})
          </button>
          <button onClick={() => save("history", h)}>
            Complete available history CSV ({h.length})
          </button>
          {sectors.length > 0 && (
            <button onClick={() => save("gva", sectors)}>
              GVA sector CSV ({sectors.length})
            </button>
          )}
        </div>
        <details>
          <summary>Source details · snapshot {snapshot}</summary>
          <p>
            Original source levels and bases are retained. Missing publication
            dates are unknown. The snapshot identifies this archive response,
            separate from model training snapshots.
          </p>
          <Table
            heads={[
              "Period",
              "Value",
              "Original",
              "Base of original",
              "Class",
              "Source",
            ]}
            rows={h.map((o) => [
              o.period,
              fmt(o.value),
              fmt(o.original),
              o.original_base,
              o.kind,
              <a key={o.period} href={o.source}>
                MoSPI JSON
              </a>,
            ])}
          />
        </details>
        <Links code={code} />
      </Box>
      <Box title="Revision history">
        <p>
          First captured values can already include revisions. The archive is
          incomplete.
        </p>
        {rev.length ? (
          <>
            <VintageView key={snapshot} items={archive.revisions} />
            <Table
              heads={[
                "Period",
                "Value",
                "Change",
                "Change %",
                "Classification",
                "Published",
                "Retrieved",
                "Source",
              ]}
              rows={rev.map((o) => [
                o.period,
                fmt(o.value),
                fmt(o.difference),
                fmt(o.revision_pct),
                o.classification,
                o.published,
                o.retrieved,
                <a key={o.release} href={o.source}>
                  Source
                </a>,
              ])}
            />
            <button onClick={() => save("revisions", rev)}>
              Download revisions
            </button>
          </>
        ) : (
          <p>No changed headline values captured for this series.</p>
        )}
      </Box>
    </>
  );
}

export function annual(h: Obs[], start: string) {
  const values = [0, 3, 6, 9].map((n) =>
    h.find((o) => o.period === shift(start, n)),
  );
  return values.every(Boolean)
    ? values.reduce((sum, o) => sum + o!.value, 0)
    : null;
}

export function Gdp({ archive }: Data) {
  const { q, change } = useChoice();
  const { history: h, sectors } = archive;
  const levels = new Map(h.map((o) => [o.period, o.value]));
  const get = (d: string) => levels.get(d);
  function growth(d: string) {
    const a = get(d),
      b = get(shift(d, -12));
    return a && b ? ratio(a, b) : null;
  }
  const rates = h.map((o) => growth(o.period));
  const known = h
    .map((o, i) => ({ date: o.period, g: rates[i] }))
    .filter((o) => o.g != null)
    .sort((a, b) => a.g! - b.g!);
  const end = h.find((o) => o.period === q.get("quarter")) ?? h[h.length - 1];
  const d = end.period,
    year = shift(d, -12),
    prev = shift(d, -3),
    y = get(year),
    p = get(prev),
    g = growth(d),
    old = growth(prev);
  const years = h.filter(
    (o) => o.period.slice(5, 7) === "04" && annual(h, o.period) != null,
  );
  const name = (o: Obs) => o.series.split(".")[5];
  const groups = Array.from(new Set(sectors.map(name))).filter(
    (k) => k !== "total",
  );
  const key = groups.find((x) => x === q.get("sector")) ?? groups[0];
  const sectorLevels = new Map(
    sectors.map((o) => [name(o) + "/" + o.period, o.value]),
  );
  const value = (k: string, t: string) => sectorLevels.get(k + "/" + t);
  const total = value("total", d),
    prior = value("total", year);
  function residual(t: string) {
    const components = groups.map((k) => value(k, t)),
      all = value("total", t);
    return groups.length === 8 && components.every((v) => v != null) && all
      ? all - components.reduce<number>((s, v) => s + v!, 0)
      : null;
  }
  const diff = residual(d),
    before = residual(year);
  const additive =
    diff != null &&
    before != null &&
    Math.abs(diff) <= 4.5 &&
    Math.abs(before) <= 4.5;
  const industry = groups
    .map((k) => {
      const a = value(k, d),
        b = value(k, year);
      return {
        k,
        a,
        b,
        growth: a && b ? ratio(a, b) : null,
        share: a && total ? (100 * a) / total : null,
        contribution:
          additive && a && b && prior ? (100 * (a - b)) / prior : null,
      };
    })
    .sort((x, y) => (y.growth ?? -Infinity) - (x.growth ?? -Infinity));
  return (
    <>
      <Box title="Real GDP · quarterly intelligence">
        <div className="controls">
          <Select
            label="Quarter starting"
            options={h.map((o) => o.period)}
            value={d}
            onChange={(quarter) => change({ quarter })}
          />
          <a href={end.source}>MoSPI national accounts</a>
        </div>
        <p>
          <strong>
            {fy(d)} · ₹{fmt(end.value)} crore
          </strong>{" "}
          · constant {end.base} prices ·{" "}
          {end.classification || "classification unverified"} · published{" "}
          {end.published ? indiaStamp(end.published) : "date unavailable"} · {h.length} quarters available
        </p>
        {y && (
          <p>
            Compared with {fy(year)} (₹{fmt(y)} crore), output changed by ₹
            {fmt(end.value - y)} crore or {fmt(g)}%.
          </p>
        )}
        {p && (
          <p>
            Compared with {fy(prev)} (₹{fmt(p)} crore), the change was{" "}
            {fmt(ratio(end.value, p))}%. This quarter-on-quarter figure includes
            seasonal patterns.
          </p>
        )}
        {g != null && old != null && (
          <p>
            YoY growth{" "}
            {g > old ? "accelerated" : g < old ? "slowed" : "held steady"} from{" "}
            {fmt(old)}% in {fy(prev)} to {fmt(g)}% ({fmt(g - old)} percentage
            points).
          </p>
        )}
        <p>
          Derived growth uses published levels, so rounding may differ from
          official rates. Historical comparisons cover the full available span.
          GDP forecasts lack enough qualifying origins for ranking.
        </p>
        <Plot
          label="Real GDP · ₹ crore"
          series={{ Level: h.map((o) => o.value) }}
          dates={h.map((o) => fy(o.period))}
        />
        <Plot
          label="Derived year-on-year growth · %"
          series={{ Growth: rates }}
          dates={h.map((o) => fy(o.period))}
        />
        {known.length > 0 && (
          <p>
            Highest {fmt(known.at(-1)!.g)}% in {fy(known.at(-1)!.date)} · lowest{" "}
            {fmt(known[0].g)}% in {fy(known[0].date)}.
          </p>
        )}
        <p>
          Trailing four quarters to {fy(d)} · ₹{fmt(annual(h, shift(d, -9)))}{" "}
          crore
        </p>
        <Table
          heads={["Complete fiscal year", "GDP ₹ crore", "Change %"]}
          rows={years.map((o) => {
            const v = annual(h, o.period)!,
              b = annual(h, shift(o.period, -12));
            return [fy(o.period).slice(3), fmt(v), fmt(b ? ratio(v, b) : null)];
          })}
        />
        <Links code="gdp" />
      </Box>
      <Box title="Gross value added by sector">
        <p>
          {fy(d)} versus {fy(year)} · Total GVA ₹{fmt(total)} crore. GDP
          includes net product taxes. The eight groups exclude the total. Shares
          divide sector output by total GVA. Contribution in percentage points
          divides each sector’s annual change by prior-year total GVA.
        </p>
        <p>
          Rounding residual · ₹{fmt(diff)} crore. Contributions require both
          quarters to reconcile within ₹4.5 crore, allowing half a crore per
          rounded entry including the total.
        </p>
        {industry[0]?.growth != null && (
          <p>
            Highest observed sector growth · {industry[0].k} at{" "}
            {fmt(industry[0].growth)}%. Negative rates indicate contraction.
          </p>
        )}
        <Table
          heads={[
            "Group",
            "₹ crore",
            "Year ago",
            "Growth %",
            "Share %",
            "Contribution pp",
          ]}
          rows={industry.map((o) => [
            o.k,
            fmt(o.a),
            fmt(o.b),
            fmt(o.growth),
            fmt(o.share),
            fmt(o.contribution),
          ])}
        />
        {key && (
          <>
            <Select
              label="Sector trend"
              options={groups}
              value={key}
              onChange={(sector) => change({ sector })}
            />
            <Plot
              label="Sector GVA · ₹ crore"
              dates={h.map((o) => fy(o.period))}
              series={{ [key]: h.map((o) => value(key, o.period) ?? null) }}
            />
          </>
        )}
      </Box>
    </>
  );
}
