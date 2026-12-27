# ruff: noqa: E501
"""Machine-readable historical coverage report from the LOCAL database (read-only).

    python -m pipeline.ingest.coverage_report                   # JSON on stdout
    python -m pipeline.ingest.coverage_report --out reports/data-coverage.json

For every stored series: span, months stored, missing months, snapshots, revisions, provenance gaps.
For every indicator: whether ONE comparable series (one base year) covers the latest five years.
Months from different base years are never added together into a "continuous" history.
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import psycopg

from pipeline.ingest.config import database_url
from pipeline.ingest.safety import RemoteTargetRefused, require_allowed_host

WINDOW_MONTHS = 60
# The only pair the publisher itself links (Annexure V of the CPI-2024 FAQs: Back = old series x linking factor).
OFFICIAL_LINKED = {
    "CPI": (
        "mospi.cpi.2024.back.all_india.combined.general.index",
        "mospi.cpi.2024.current.all_india.combined.general.index",
    )
}
# The series the forecasting registry trains on (pipeline.forecasting.experiments.INDICATORS).
FORECAST_SERIES = {
    "CPI": "mospi.cpi.2024.current.all_india.combined.general.index",
    "WPI": "mospi.wpi.2022-23.india.all_commodities.index",
    "IIP": "mospi.iip.2022-23.india.general.index",
}
HEADLINE = {"CPI": ".general.index", "WPI": ".all_commodities.index", "IIP": ".india.general.index"}

SERIES_SQL = """
WITH cur AS (
  SELECT DISTINCT ON (o.series_id, o.period_date) o.series_id, o.period_date
    FROM observations o JOIN releases r ON r.id = o.release_id
   ORDER BY o.series_id, o.period_date, r.retrieved_at DESC, r.id DESC
)
SELECT s.code, s.indicator, s.base_year, s.unit,
       (SELECT array_agg(period_date ORDER BY period_date) FROM cur WHERE cur.series_id = s.id) AS months,
       (SELECT count(DISTINCT o.release_id) FROM observations o WHERE o.series_id = s.id) AS snapshots,
       (SELECT count(*) FROM observation_revisions v WHERE v.series_id = s.id) AS revised_months,
       (SELECT count(*) FROM (SELECT period_date FROM observations o WHERE o.series_id = s.id
                               GROUP BY period_date HAVING count(*) > 1) d) AS months_in_several_snapshots,
       (SELECT count(*) FROM observations o WHERE o.series_id = s.id) AS observations,
       (SELECT count(*) FROM observations o JOIN releases r ON r.id = o.release_id
         WHERE o.series_id = s.id AND r.published_at IS NULL AND NOT EXISTS (SELECT 1 FROM publication_evidence pe WHERE pe.observation_id=o.id)) AS obs_without_published_at,
       (SELECT count(*) FROM observations o JOIN releases r ON r.id = o.release_id
         WHERE o.series_id = s.id
           AND (r.source_url IS NULL OR r.content_sha256 IS NULL OR NOT EXISTS (SELECT 1 FROM source_artifacts sa WHERE sa.release_id=r.id))) AS obs_without_source_artifact
  FROM series s ORDER BY s.indicator, s.base_year DESC, s.code
"""


def _n(d: date) -> int:
    return d.year * 12 + d.month - 1


def _ym(n: int) -> str:
    return f"{n // 12}-{n % 12 + 1:02d}"


def analyse_series(
    code: str, indicator: str, base_year: str | None, unit: str, months: list[date], extra: dict[str, int]
) -> dict[str, Any]:
    ns = sorted({_n(m) for m in months})
    have = set(ns)
    stride = 3 if indicator == "GDP" else 1
    missing = [_ym(n) for n in range(ns[0], ns[-1] + 1, stride) if n not in have] if ns else []
    return {
        "code": code, "indicator": indicator, "base_year": base_year, "unit": unit,
        "kind": "level" if code.endswith(".level") else "index" if code.endswith(".index") else "official_rate",
        "frequency": "quarterly" if stride==3 else "monthly",
        "periods_stored":len(ns),"periods_expected":len(ns)+len(missing),"missing_periods":missing,
        "first": _ym(ns[0]) if ns else None, "last": _ym(ns[-1]) if ns else None,
        "months_stored": len(ns), "months_in_span": len(ns)+len(missing),
        "missing_months": missing,
        "off_first_of_month": sum(1 for m in months if m.day != 1),
        **extra,
    }  # fmt: skip


def five_year_analysis(
    indicator: str, series: list[dict[str, Any]], month_sets: dict[str, set[int]]
) -> dict[str, Any]:
    """Which single series covers the latest five years? Bases are reported separately, never summed."""
    head = [s for s in series if s["indicator"] == indicator and s["code"].endswith(HEADLINE[indicator])]
    if not head:
        return {"indicator": indicator, "status": "no_data"}
    end = max(max(month_sets[s["code"]]) for s in head)
    window = set(range(end - WINDOW_MONTHS + 1, end + 1))
    rows = []
    for s in head:
        covered = len(window & month_sets[s["code"]])
        rows.append({"series": s["code"], "base_year": s["base_year"], "months_in_window": covered,
                     "covers_whole_window": covered == WINDOW_MONTHS})  # fmt: skip
    one = [r["series"] for r in rows if r["covers_whole_window"]]
    union = set().union(*(window & month_sets[s["code"]] for s in head))
    best_single = max((r["months_in_window"] for r in rows), default=0)
    forecast_code = FORECAST_SERIES.get(indicator)
    linked = OFFICIAL_LINKED.get(indicator)
    linked_months = None
    if linked and all(c in month_sets for c in linked):
        linked_months = len(window & set().union(*(month_sets[c] for c in linked)))
    return {
        "indicator": indicator,
        "window": f"{_ym(min(window))} .. {_ym(end)}",
        # Requirement 2 matrix: these five numbers are NOT interchangeable.
        "A_calendar_months_in_window": WINDOW_MONTHS,
        "B_months_with_an_observation_in_any_series": len(union),
        "C_months_on_one_comparable_series": best_single,
        "D_months_spanning_different_bases": len(union) if len(union) > best_single else None,
        "E_forecast_eligible_months": len(month_sets.get(forecast_code, set())) if forecast_code else None,
        "forecast_series": forecast_code,
        "official_linked_months": linked_months,
        "official_linked_pair": list(linked) if linked else None,
        "single_series_covers_window": bool(one),
        "series_covering_whole_window": one,
        "per_series": sorted(rows, key=lambda r: -r["months_in_window"]),
        "months_with_data_in_any_series": len(union),
        "union_is_one_comparable_index": False,
        "note": (
            "A month counted only through a second base year is available but cannot be chained to the "
            "first without a verified linking method. CPI Back + Current is the one pair MoSPI itself "
            "publishes as a linked series on base 2024 (see official_linked_months); ArthaSense still "
            "keeps them as two segments and does not forecast across them without approval."
        ),
    }


def build_report(rows: list[tuple[Any, ...]], linking_factors: int, host: str) -> dict[str, Any]:
    series, month_sets = [], {}
    for code, ind, base, unit, months, snaps, revised, multi, total, no_pub, no_art in rows:
        months = months or []
        s = analyse_series(code, ind, base, unit, months, {
            "observations": total, "snapshots": snaps, "months_with_revised_values": revised,
            "months_present_in_several_snapshots": multi,
            "observations_without_published_at": no_pub,
            "observations_without_source_artifact": no_art,
        })  # fmt: skip
        series.append(s)
        month_sets[code] = {_n(m) for m in months}
    indicators = sorted({s["indicator"] for s in series} & set(HEADLINE))
    return {
        "generated_at": datetime.now(UTC).isoformat(timespec="seconds"),
        "database_host": host,
        "official_linking_factors_stored": linking_factors,
        "series": series,
        "five_year_window": [five_year_analysis(i, series, month_sets) for i in indicators],
        "metadata_gaps": {
            "published_at_missing_on_every_observation": all(
                x["observations_without_published_at"] == x["observations"] for x in series
            ),
            "reason": "Bulk MoSPI API snapshots lack publication dates. Selected observation dates are separately verified in publication_evidence.",
        },
    }  # fmt: skip


def annual_change(values, period):
    """Absolute calendar lookup, never the twelfth previous available row."""
    current = values.get(period)
    prior = values.get(period.replace(year=period.year - 1))
    return None if current is None or prior is None or prior == 0 else 100 * (current / prior - 1)


def headline_checks(conn):
    from pipeline.forecasting.experiments import INDICATORS
    from pipeline.ingest.preview import LATEST_SQL

    out = {}
    for name, code in INDICATORS.items():

        def series(key):
            return dict(conn.execute(LATEST_SQL, (key, date(1900, 1, 1), date.max)))

        levels = series(code)
        if not levels:
            continue
        rate_code = code.rsplit(".", 1)[0] + (".inflation_yoy" if name == "cpi" else ".growth_yoy")
        rates = series(rate_code)
        changes = {d: annual_change(levels, d) for d in levels}
        diff = {str(d): float(changes[d] - v) for d, v in rates.items() if changes.get(d) is not None}
        last = max(levels)
        out[name] = {
            "period": str(last),
            "official_yoy_pct": str(rates[last]) if last in rates else None,
            "derived_yoy_pct": float(changes[last]) if changes[last] is not None else None,
            "comparable_rates": len(diff),
            "max_absolute_difference_pp": max(map(abs, diff.values()), default=None),
            "review_over_0_1pp": {k: v for k, v in diff.items() if abs(v) > 0.1},
            "unavailable_calendar_pairs": sum(v is None for v in changes.values()),
        }
    return out


def run(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="python -m pipeline.ingest.coverage_report", description=__doc__)
    p.add_argument("--out", type=Path, help="write JSON here instead of stdout")
    p.add_argument("--allow-host", default=None)
    a = p.parse_args(argv)
    url = database_url()
    if not url:
        print("Error: ARTHASENSE_DATABASE_URL is not set", file=sys.stderr)
        return 2
    try:
        host = require_allowed_host(url, a.allow_host)
    except RemoteTargetRefused as exc:
        print(str(exc), file=sys.stderr)
        return 2
    try:
        with psycopg.connect(url, connect_timeout=5) as conn:
            conn.read_only = True
            rows = conn.execute(SERIES_SQL).fetchall()
            changes = headline_checks(conn)
            linking = conn.execute("SELECT count(*) FROM linking_factors").fetchone()[0]
    except psycopg.Error as exc:
        print(f"Database error: {type(exc).__name__}", file=sys.stderr)
        return 1
    report = build_report(rows, linking, host)
    report["headline_change_checks"] = changes
    for series in report["series"]:
        series["severity"] = (
            "CRITICAL"
            if series["observations_without_source_artifact"] or series["off_first_of_month"]
            else "WARNING"
            if series["missing_periods"] or series["observations_without_published_at"]
            else "INFORMATIONAL"
        )
    text = json.dumps(report, indent=2) + "\n"
    if a.out:
        a.out.parent.mkdir(parents=True, exist_ok=True)
        a.out.write_text(text, encoding="utf-8")
        print(f"Wrote {a.out}")
    else:
        print(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(run())
