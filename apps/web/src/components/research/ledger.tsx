"use client";
import { displayName } from "@/lib/presentation";
import { type Data, fmt, download, unit } from "./math";
import { Box, Table, Select, useChoice } from "./ui";

export function Ledger({ runs, code, archive }: Data) {
  const all = runs
    .filter((r) => r.kind === "forecast")
    .flatMap((r) =>
      r.rows.map((p) => ({
        ...p,
        absolute_error: p.error == null ? null : Math.abs(p.error),
        squared_error: p.error == null ? null : p.error ** 2,
        indicator: code,
        unit: unit(code),
        model: r.model,
        run: r.id,
        issued: r.issued,
        snapshot: r.snapshot,
        base_year: archive.history.at(-1)?.base,
      })),
    )
    .sort((a, b) => a.target.localeCompare(b.target));
  // The earliest qualifying issue represents each model, step and target once.
  const groups = new Map<string, Map<string, (typeof all)[number]>>();
  for (const p of all) {
    if (p.status !== "published" || p.error == null) continue;
    const key = p.model + " · " + p.step;
    const group = groups.get(key) ?? new Map<string, typeof p>();
    const existing = group.get(p.target);
    if (!existing || Date.parse(p.issued) < Date.parse(existing.issued))
      group.set(p.target, p);
    groups.set(key, group);
  }
  const { q, change } = useChoice();
  const filter = q.get("outcome") || "All";
  const rows = all.filter((p) => filter === "All" || p.status === filter);
  const count = (s: string) =>
    new Set(
      all
        .filter((r) => s === "All" || r.status === s)
        .map((r) => r.run + "-" + r.target),
    ).size;
  const states = [
    "All",
    "pending",
    "published",
    "revised",
    "unverified",
    "excluded",
  ];
  return (
    <Box title={"Prospective tracker · " + code.toUpperCase()}>
      <p>
        Issued points and outcomes by status. Revised releases stay separate.
        Publication must follow issuance. Missing publication evidence prevents
        scoring.
      </p>
      <p>
        {states.map((s) => s + " " + count(s)).join(" · ")} · Evaluated{" "}
        {count("published")}
      </p>
      {count("published") > 0 && (
        <p role="status">
          Distinct target periods with a first publication ·{" "}
          {
            new Set(
              all.filter((p) => p.status === "published").map((p) => p.target),
            ).size
          }
          . Multiple models for one period share the same actual reading.
          Positive errors mean the forecast was too high.
        </p>
      )}
      <div className="controls">
        <Select
          label="Outcome"
          options={states}
          value={filter}
          onChange={(outcome) => change({ outcome })}
        />
        {rows.length > 0 && (
          <button onClick={() => download(code + "-prospective", rows)}>
            Download issued forecasts
          </button>
        )}
      </div>
      <Table
        heads={[
          "Model",
          "Issued",
          "Origin",
          "Target",
          "Step",
          "Forecast",
          "80%",
          "95%",
          "Actual",
          "Status",
          "Signed error",
          "Absolute error",
          "Published",
          "Run",
        ]}
        rows={rows.map((p) => [
          displayName(p.model),
          p.issued,
          p.origin,
          p.target,
          p.step,
          fmt(p.prediction),
          fmt(p.lo80) + " / " + fmt(p.hi80),
          fmt(p.lo95) + " / " + fmt(p.hi95),
          fmt(p.actual),
          p.status,
          fmt(p.error),
          fmt(p.absolute_error),
          p.publication,
          p.run,
        ])}
      />
      <p>
        Errors in {unit(code)}. Compare first documented estimates separately by
        model and horizon. At least five independent targets are needed.
      </p>
      {Array.from(groups, ([k, targets]) => {
        const distinct = Array.from(targets.values());
        return distinct.length >= 5 ? (
          <p key={k}>
            {displayName(k.split(" · ")[0])} · {k.split(" · ")[1]} · earliest
            issue per target · n={distinct.length} · MAE{" "}
            {fmt(
              distinct.reduce((s, p) => s + Math.abs(p.error!), 0) /
                distinct.length,
            )}
          </p>
        ) : null;
      })}
    </Box>
  );
}
