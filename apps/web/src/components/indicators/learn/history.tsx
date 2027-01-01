import { useState, useRef, type PointerEvent } from "react";
import { num, period, step, trend } from "@/components/overview/pulse-data";
import { scope, fmt, level, common, type Story, type Row } from "./economics";
import { inLakhCrore } from "@/lib/forecast-meta";
export function History({
  story,
  onPick,
  selected,
  render,
  annual = false,
  nominal = false,
}: {
  story: Story;
  onPick: (n: number) => void;
  selected: number;
  render?: (r: Row, level: boolean) => import("react").ReactNode;
  annual?: boolean;
  nominal?: boolean;
}) {
  const { id, base } = story,
    code = id.toUpperCase();
  const [extended, extend] = useState(!!story.back?.length);
  const rows = extended ? [...(story.back ?? []), ...story.rows] : story.rows;
  const [months, zoom] = useState(0),
    [levels, measure] = useState(
      rows.some((r) => r.n === selected && r.rate == null && r.level != null),
    ),
    [peer, toggle] = useState(false),
    [hover, inspect] = useState<number | null>(null),
    [large, expand] = useState(false);
  const modal = useRef<HTMLDialogElement>(null),
    opener = useRef<HTMLButtonElement>(null),
    scroll = useRef(0);
  const available = peer
    ? common(rows)
    : rows.filter((r) => (levels ? r.level != null : r.rate != null));
  const choices = [12, 36, 60, 120].filter(
    (m) => available.length && available.at(-1)!.n - available[0].n >= m,
  );
  const data = scope(available, months);
  const end = data.at(-1),
    first = data[0];
  const select = (n: number) => {
    inspect(null);
    onPick(n);
  };
  const reset = () => {
    zoom(0);
    extend(!!story.back?.length);
    measure(!story.rows.some((r) => r.rate != null));
    const both = false;
    toggle(both);
    select(
      (both ? common(rows) : story.rows.filter((r) => r.rate != null)).at(-1)
        ?.n ?? story.rows.at(-1)!.n,
    );
  };
  const controls = (
    <div className="tools">
      <button
        disabled={!rows.some((r) => r.rate != null)}
        aria-pressed={!levels}
        onClick={() => {
          measure(false);
          if (!rows.some((r) => r.n === selected && r.rate != null))
            select(rows.filter((r) => r.rate != null).at(-1)?.n ?? selected);
          zoom(0);
        }}
      >
        Annual %
      </button>
      <button
        disabled={!rows.some((r) => r.level != null)}
        aria-pressed={levels}
        onClick={() => {
          measure(true);
          toggle(false);
          zoom(0);
        }}
      >
        Level
      </button>
      {id === "wpi" && !levels && (
        <button
          disabled={!common(rows).length}
          aria-pressed={peer}
          onClick={() => {
            toggle(!peer);
            select(
              (peer ? rows.filter((r) => r.rate != null) : common(rows)).at(-1)!
                .n,
            );
            zoom(0);
          }}
        >
          Compare CPI
        </button>
      )}
      {!!story.back?.length && (
        <button
          aria-pressed={extended}
          onClick={() => {
            extend(!extended);
            zoom(0);
            select(story.rows.at(-1)!.n);
          }}
        >
          Include earlier history
        </button>
      )}
      {choices.map((m) => (
        <button
          key={m}
          aria-pressed={m === months}
          onClick={() => {
            zoom(m);
            select(available.at(-1)!.n);
          }}
        >
          {m / 12}Y
        </button>
      ))}
      <button aria-pressed={!months} onClick={() => zoom(0)}>
        All
      </button>
      <button onClick={reset}>Reset</button>
    </div>
  );
  if (!end)
    return (
      <div className="history">
        {controls}
        <p>No comparable observations. Try another measure.</p>
      </div>
    );
  const active = data.find((r) => r.n === (hover ?? selected)) ?? end,
    index = data.indexOf(active);
  const unit = levels
    ? id === "gdp"
      ? "₹ lakh crore"
      : "Index points"
    : "Year-on-year %";
  const val = (r: Row) =>
    levels ? (id === "gdp" ? inLakhCrore(r.level!) : r.level!) : r.rate!;
  const values = data.flatMap((r) => (peer ? [val(r), r.peer!] : [val(r)]));
  const min = Math.min(...values),
    max = Math.max(...values),
    span = max - min || 1;
  const x = (n: number) =>
    first === end ? 324 : 72 + (534 * (n - first.n)) / (end.n - first.n);
  const y = (v: number) => 185 - (160 * (v - min)) / span;
  const label = (n: number) =>
    annual
      ? "FY " +
        Math.floor(n / 12) +
        "–" +
        String(Math.floor(n / 12) + 1).slice(-2)
      : period(id, n);
  function pick(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect(),
      px =
        (e.clientX - rect.left - rect.width / 2) /
          Math.min(rect.width / 640, rect.height / 230) +
        320;
    return data.reduce((a, r) =>
      Math.abs(x(r.n) - px) < Math.abs(x(a.n) - px) ? r : a,
    ).n;
  }
  const source =
    (id === "wpi"
      ? levels
        ? "OEA via MoSPI · official index"
        : "OEA via MoSPI · WPI calculated from index"
      : "MoSPI · " +
        (nominal ? "nominal " : "") +
        (annual
          ? "financial years · calculated"
          : levels
            ? "published levels"
            : "annual rates · see reading details")) +
    " · base " +
    base +
    (peer ? " · CPI official, base 2024" : "") +
    (extended ? " · earlier history included" : "");
  const read = (r: Row) =>
    levels
      ? id === "gdp"
        ? "₹" + num(val(r)) + " lakh crore"
        : level(id, r.level)
      : fmt(r.rate);
  const highest = data.reduce((a, r) => (val(a) > val(r) ? a : r));
  const lowest = data.reduce((a, r) => (val(a) < val(r) ? a : r));
  const chart = (
    <svg
      viewBox="0 0 640 230"
      role="img"
      aria-label={
        code + " " + unit + ", " + label(first.n) + " to " + label(end.n)
      }
      onPointerMove={(e) => {
        if (e.pointerType === "mouse" && !e.buttons) inspect(pick(e));
      }}
      onPointerLeave={() => inspect(null)}
      onPointerUp={(e) => select(pick(e))}
    >
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <path
            d={"M72," + (25 + f * 160) + "h534"}
            stroke="#729c94"
            strokeOpacity=".36"
            strokeDasharray="4 5"
          />
          <text
            x="65"
            y={31 + 160 * f}
            fill="#d5ebe5"
            textAnchor="end"
            fontSize="17"
          >
            {num(min + (1 - f) * span, 1)}
          </text>
        </g>
      ))}
      <path
        d={trend(data, annual ? 12 : step(id), x, (r) => y(val(r)))}
        stroke="#8cead5"
        strokeWidth="3.5"
        fill="none"
      />
      {peer && (
        <path
          d={trend(data, 1, x, (r) => y(r.peer!))}
          stroke="#ffce81"
          strokeDasharray="7 5"
          strokeWidth="3"
          fill="none"
        />
      )}
      {data.map((r) => (
        <g key={r.n}>
          <circle
            cx={x(r.n)}
            cy={y(val(r))}
            r={r === active ? 6 : 2.4}
            fill="#8cead5"
          />
          {peer && (
            <circle
              cx={x(r.n)}
              cy={y(r.peer!)}
              r={r === active ? 6 : 2}
              fill="#ffce81"
            />
          )}
        </g>
      ))}
      <path
        d={"M" + x(active.n) + ",10v182"}
        stroke="#ffda90"
        strokeDasharray="3 4"
      />
      {[first, ...(first === end ? [] : [end])].map((r, i) => (
        <text
          key={r.n}
          x={i ? 614 : 60}
          y="220"
          fontSize="19"
          fill="#dfefe9"
          textAnchor={i ? "end" : "start"}
        >
          {label(r.n)}
        </text>
      ))}
    </svg>
  );
  function download(svg: boolean) {
    const plot =
      modal.current?.parentElement?.querySelector(".history svg")?.outerHTML;
    const body = svg
      ? '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="520"><rect width="100%" height="100%" fill="#103b37"/><g font-family="Arial" font-size="20" fill="white"><text x="35" y="42">' +
        code +
        " · " +
        unit +
        (peer ? " · CPI dashed" : "") +
        '</text><text x="35" y="488">' +
        source +
        "</text></g>" +
        plot?.replace("<svg ", '<svg y="65" width="960" height="345" ') +
        "</svg>"
      : [
          [
            "Period",
            code + " · " + unit,
            ...(peer ? ["CPI · " + unit] : []),
            "Source",
          ],
          ...data.map((r) => [
            label(r.n),
            val(r),
            ...(peer ? [r.peer] : []),
            source + (r.status ? " · " + r.status : ""),
          ]),
        ]
          .map((row) =>
            row
              .map((v) => '"' + String(v).replaceAll('"', '""') + '"')
              .join(","),
          )
          .join("\r\n");
    const a = document.createElement("a");
    a.download = id + "-history." + (svg ? "svg" : "csv");
    a.href = URL.createObjectURL(
      new Blob([body], {
        type: svg ? "image/svg+xml" : "text/csv;charset=utf-8",
      }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const body = (
    <div
      className="history"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !large) select(end.n);
      }}
    >
      <div className="line">
        <b>
          {code} · {unit}
          {peer && " · WPI solid / CPI dashed"}
        </b>
        {large ? (
          <button onClick={() => modal.current?.close()}>Close chart</button>
        ) : (
          <button
            ref={opener}
            onClick={() => {
              scroll.current = window.scrollY;
              expand(true);
              modal.current?.showModal();
            }}
          >
            Expand chart ↗
          </button>
        )}
      </div>
      {controls}
      {extended && (
        <p>
          {id === "cpi"
            ? "MoSPI · base 2024 · back series through Dec 2024."
            : "Earlier observations include linked history. Annual changes on earlier levels are calculated."}
        </p>
      )}
      {id === "wpi" && !levels && !common(rows).length && (
        <p>No compatible CPI months available for comparison.</p>
      )}
      {chart}
      <input
        type="range"
        aria-label="Inspect history"
        min={0}
        max={data.length - 1}
        value={index}
        aria-valuetext={label(active.n) + " " + read(active)}
        onChange={(e) => select(data[+e.target.value].n)}
        onKeyDown={(e) => {
          if (e.key === "Enter") select(active.n);
        }}
      />
      <div className="line">
        <button
          aria-label="Previous observation"
          disabled={!index}
          onClick={() => select(data[index - 1].n)}
        >
          ←
        </button>
        <strong>
          {label(active.n)} · {code} {read(active)}
          {active.status && <small>{active.status}</small>}
          {peer && <span> · CPI {fmt(active.peer)} dashed</span>}
        </strong>
        <button
          aria-label="Next observation"
          disabled={index === data.length - 1}
          onClick={() => select(data[index + 1].n)}
        >
          →
        </button>
      </div>
      {peer && (
        <p>
          WPI minus CPI ·{" "}
          {fmt(active.rate! - active.peer!, " percentage points")} · shared
          months only
        </p>
      )}
      <div className="tools">
        <button onClick={() => select(end.n)}>Latest</button>
        <button onClick={() => download(false)}>CSV</button>
        <button onClick={() => download(true)}>Save SVG</button>
        <small>Axis fits range · {data.length} observations</small>
      </div>
      <details>
        <summary>Values and range</summary>
        <p>{source}</p>
        <p>
          Highest {read(highest)} in {label(highest.n)} · lowest {read(lowest)}{" "}
          in {label(lowest.n)} for {code} in this selection.
        </p>
        <table>
          <caption>
            {unit} · {code}
          </caption>
          <thead>
            <tr>
              <th>Period</th>
              <th>{code}</th>
              {peer && <th>CPI</th>}
            </tr>
          </thead>
          <tbody>
            {data.map((r) => (
              <tr key={r.n}>
                <td>{label(r.n)}</td>
                <td>{read(r)}</td>
                {peer && <td>{fmt(r.peer)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
  return (
    <>
      {render?.(active, levels)}
      <div className="history-frame">
        {!large && body}
        <dialog
          aria-label="Expanded history"
          ref={modal}
          onClose={() => {
            expand(false);
            requestAnimationFrame(() => {
              opener.current?.focus({ preventScroll: true });
              window.scrollTo(0, scroll.current);
            });
          }}
        >
          {large && body}
        </dialog>
      </div>
    </>
  );
}
