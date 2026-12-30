import { useState } from "react";
import { type Obs, fmt } from "./math";
import { Select } from "./ui";
import { asPublished } from "./vintage";

export function VintageView({ items }: { items: Obs[] }) {
  const periods = Array.from(new Set(items.map((o) => o.period)))
    .sort()
    .reverse();
  const [period, choose] = useState(periods[0]);
  const rows = items
    .filter((o) => o.period === period)
    .sort((a, b) => Date.parse(a.retrieved) - Date.parse(b.retrieved));
  const [day, setDay] = useState("");
  const first = rows[0],
    last = rows.at(-1);
  if (!first || !last) return null;
  const reading = asPublished(rows, day);
  return (
    <section className="space-y-3">
      <h3>What was known then?</h3>
      <div className="controls">
        <Select
          label="Revised period"
          value={period}
          options={periods}
          onChange={choose}
        />
        <label>
          Published by (IST)
          <input
            type="date"
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </label>
      </div>
      <p>
        First captured {fmt(first.value)} → latest captured {fmt(last.value)} ·
        change {fmt(last.value - first.value)} {last.unit}
      </p>
      <p role="status">
        {!day
          ? "Choose a date to inspect the latest documented publication by that day."
          : reading
            ? "Published value " +
              fmt(reading.value) +
              " · " +
              reading.classification +
              " · " +
              reading.published
            : "Publication history is incomplete or no release was verified by this date."}
      </p>
      <p>
        Publication dates describe public availability. The archive may have
        received the release later.
      </p>
    </section>
  );
}
