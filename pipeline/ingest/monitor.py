"""Check the official source for new or revised releases (and optionally store them).

    python -m pipeline.ingest.monitor                      # DRY RUN: prints a JSON report, writes nothing
    python -m pipeline.ingest.monitor --apply              # stores new / revised snapshots (local DB only)
    python -m pipeline.ingest.monitor --only wpi:2011-12   # one target

Safe by default:
  * Dry run is the default and opens a READ ONLY connection.
  * --apply refuses non-local database hosts unless --allow-host names them (see pipeline.ingest.safety).
  * One run at a time (PostgreSQL advisory lock). A second run exits with status "skipped_locked".
  * A failing source (HTTP error, changed format, failed validation) stops that target, stores nothing for
    it, and is logged. Other targets still run.
  * Revisions never overwrite: a changed value arrives as a NEW snapshot (release); older snapshots remain.
  * Nothing here is scheduled. Wire it to cron or a platform scheduler yourself (see docs/DATA-FOUNDATION.md).
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from typing import Any

import psycopg

from pipeline.ingest import cpi, cpi_legacy, iip, nas, wpi
from pipeline.ingest.common import FetchError, ValidationError
from pipeline.ingest.config import database_url
from pipeline.ingest.evidence import attach_evidence, make_recording_client
from pipeline.ingest.preview import LATEST_SQL, SeriesPreview, capture_store, preview_year
from pipeline.ingest.runner import Ingester, fetch_range, make_client
from pipeline.ingest.safety import RemoteTargetRefused, require_allowed_host
from pipeline.sources.mospi import MospiClient

LOCK_KEY = "arthasense.ingest.monitor"
LARGE_MOVE_PCT = 5.0  # a month-on-month index move beyond this is flagged for review, not rejected


@dataclass(frozen=True)
class Target:
    key: str  # e.g. "wpi:2011-12"
    indicator: str  # CPI | WPI | IIP (matches freshness_policy.indicator)
    ingester: Ingester | None
    argv: tuple[str, ...]  # indicator-specific options
    base_year: str
    last_year: int | None = None  # closed series (e.g. CPI Back ends in 2024) are not re-fetched beyond this


TARGETS: tuple[Target, ...] = (
    Target("gdp:current", "GDP", None, (), nas.BASE_YEAR),
    Target("cpi:current", "CPI", cpi.INGESTER, ("--series", "Current"), "2024"),
    Target("cpi:back", "CPI", cpi.INGESTER, ("--series", "Back"), "2024", last_year=2024),
    Target("cpi:2012", "CPI", cpi_legacy.INGESTER, (), "2012", last_year=2025),
    Target("wpi:2022-23", "WPI", wpi.INGESTER, ("--base-year", "2022-23"), "2022-23"),
    Target("wpi:2011-12", "WPI", wpi.INGESTER, ("--base-year", "2011-12"), "2011-12"),
    Target("iip:2022-23", "IIP", iip.INGESTER, ("--base-year", "2022-23"), "2022-23"),
    Target("iip:2011-12", "IIP", iip.INGESTER, ("--base-year", "2011-12"), "2011-12"),
)


# ---- pure logic (unit tested) ----------------------------------------------------------------


def _month_index(d: date) -> int:
    return d.year * 12 + d.month - 1


def expected_latest_period(today: date, lag_months: int, grace_days: int) -> date:
    """Newest reference month we should already be able to see. A grace period allows for publication
    day-of-month, so we do not flag data as late on the day before it is normally released."""
    ref = today - timedelta(days=grace_days)
    n = _month_index(ref) - lag_months
    return date(n // 12, n % 12 + 1, 1)


def freshness(latest: date | None, today: date, lag_months: int, grace_days: int) -> dict[str, Any]:
    exp = expected_latest_period(today, lag_months, grace_days)
    if latest is None:
        return {
            "status": "no_data",
            "latest_period": None,
            "expected_period": exp.isoformat(),
            "months_behind": None,
        }
    behind = max(0, _month_index(exp) - _month_index(latest))
    return {
        "status": "stale" if behind else "current",
        "latest_period": latest.isoformat(),
        "expected_period": exp.isoformat(),
        "months_behind": behind,
    }


def quality_checks(sp: SeriesPreview, values: dict[date, Decimal]) -> list[dict[str, str]]:
    """Checks on one fetched series. Returns [{name,status,message}] (status pass|warn|fail)."""
    out: list[dict[str, str]] = []

    def add(name: str, ok: bool, msg_ok: str, msg_bad: str, bad: str = "warn") -> None:
        out.append({"name": name, "status": "pass" if ok else bad, "message": msg_ok if ok else msg_bad})

    add(
        "no_duplicate_periods",
        not sp.duplicates,
        "no duplicate months",
        f"duplicate months: {len(sp.duplicates)}",
        "fail",
    )
    add(
        "periods_normalised",
        not sp.problems,
        "all periods are first-of-month",
        "; ".join(sp.problems),
        "fail",
    )
    add(
        "no_missing_months_in_span",
        not sp.missing_months,
        "no gaps between first and last month",
        f"{len(sp.missing_months)} missing month(s): "
        + ", ".join(f"{m:%Y-%m}" for m in sp.missing_months[:6]),
    )
    add(
        "no_revisions_vs_stored",
        not sp.revised,
        "matches stored values",
        f"{len(sp.revised)} value(s) differ from stored",
    )
    jumps = []
    # Month-on-month change is only meaningful for index levels, never for rates (inflation, growth).
    for p in sorted(values) if sp.code.endswith(".index") else []:
        prev = date(p.year - 1, 12, 1) if p.month == 1 else date(p.year, p.month - 1, 1)
        if prev in values and values[prev] not in (0, None):
            pct = (float(values[p]) / float(values[prev]) - 1) * 100
            if abs(pct) > LARGE_MOVE_PCT:
                jumps.append(f"{p:%Y-%m} {pct:+.1f}%")
    add(
        "no_extreme_monthly_moves",
        not jumps,
        f"no month-on-month move above {LARGE_MOVE_PCT:.0f}%",
        "review: " + ", ".join(jumps[:5]),
    )
    return out


# ---- orchestration ---------------------------------------------------------------------------


def _args_for(t: Target, delay: float) -> argparse.Namespace:
    p = argparse.ArgumentParser()
    assert t.ingester is not None
    t.ingester.add_args(p)
    ns = p.parse_args(list(t.argv))
    ns.delay = delay
    return ns


def validate_snapshot(conn, observations, start: date, end: date, quarterly=False):
    """Quarantine a damaged replacement, including dropped months at either edge."""
    incoming = {}
    for code, period, value, *_ in observations:
        if period.day != 1 or (quarterly and period.month not in (1, 4, 7, 10)) or not start <= period <= end:
            raise ValidationError("Invalid observation period")
        series = incoming.setdefault(code, {})
        if period in series:
            raise ValidationError("Duplicate period")
        if value is not None and (
            not value.is_finite() or (code.endswith((".index", ".level")) and value <= 0)
        ):
            raise ValidationError("Invalid economic level")
        series[period] = value
    if not incoming:
        raise ValidationError("Empty snapshot")
    counts = {"new": 0, "unchanged": 0, "revised": 0}
    for code, values in incoming.items():
        previous = dict(conn.execute(LATEST_SQL, (code, start, end)))
        if any(values.get(d) is None for d in previous):
            raise ValidationError("Snapshot truncated")
        for period, value in values.items():
            if value is not None:
                counts[
                    "new"
                    if period not in previous
                    else "unchanged"
                    if previous[period] == value
                    else "revised"
                ] += 1
    if not sum(counts.values()):
        raise ValidationError("Empty snapshot")
    return counts


def check_gdp(client, conn, delay, apply, report):
    if hasattr(client, "take"):
        client.take()
    rows, at = nas.fetch_all(client, delay)
    values = [(r.code, r.period, r.value) for r in rows]
    if {r.code for r in rows} != set(nas.specs()):
        raise ValidationError("Incomplete NAS series set")
    changes = validate_snapshot(conn, values, date(2022, 4, 1), at.date(), True)
    report.update(changes, fetched=len(values))
    if apply and (changes["new"] or changes["revised"]):
        stats = nas.store_nas(conn, rows, at)
        report["stored_snapshots"].append(stats.release_key)
        if hasattr(client, "take"):
            attach_evidence(conn, stats.release_key, client.take())
    return report


def check_target(
    t: Target, client: MospiClient, conn: psycopg.Connection, years: list[int], delay: float, apply: bool
) -> dict[str, Any]:
    """Compare (and optionally store) the given calendar years for one target. Raises nothing for source
    failures: they are returned in the report so one broken source never hides the others."""
    report: dict[str, Any] = {
        "target": t.key, "indicator": t.indicator, "base_year": t.base_year,
        "years": years, "fetched": 0, "new": 0, "unchanged": 0, "revised": 0, "rejected": 0,
        "stored_snapshots": [], "checks": [], "failures": [],
    }  # fmt: skip
    if t.ingester is None:
        return check_gdp(client, conn, delay, apply, report)
    args = _args_for(t, delay)
    first_year = t.ingester.first_year(args)
    for i, year in enumerate(
        y for y in years if y >= first_year and (t.last_year is None or y <= t.last_year)
    ):
        if i:
            time.sleep(delay)
        if hasattr(client, "take"):
            client.take()
        try:
            records, _, at = fetch_range(t.ingester, client, year, year, delay, args)
            cap = capture_store(t.ingester, records, year, at, args)
            validate_snapshot(
                conn, cap.observations, date(year, 1, 1), min(date(year, 12, 31), datetime.now(UTC).date())
            )
        except (FetchError, ValidationError) as exc:
            report["rejected"] += 1
            report["failures"].append(f"{year}: {type(exc).__name__}")
            continue
        previews = preview_year(conn, cap)
        for sp in previews:
            vals = {p: v for c, p, v, *_ in cap.observations if c == sp.code and v is not None}
            report["fetched"] += sp.fetched
            report["new"] += len(sp.new)
            report["unchanged"] += sp.unchanged
            report["revised"] += len(sp.revised)
            report["checks"] += [{"series": sp.code, "year": year, **c} for c in quality_checks(sp, vals)]
            report.setdefault("revisions", []).extend(
                {"series": sp.code, "period": f"{p:%Y-%m}", "stored": str(old), "fetched": str(new)}
                for p, old, new in sp.revised
            )
        if apply and any(sp.new or sp.revised for sp in previews):
            stats = t.ingester.store(conn, records, year, year, at, args)
            report["stored_snapshots"].append(stats.release_key)
            if hasattr(client, "take"):
                attach_evidence(conn, stats.release_key, client.take())
    return report


def latest_periods(conn: psycopg.Connection, indicator: str) -> date | None:
    """Newest stored reference month across the indicator's series (a freshness input)."""
    row = conn.execute(
        "SELECT max(o.period_date) FROM observations o JOIN series s ON s.id = o.series_id "
        "WHERE s.indicator = %s",
        (indicator,),
    ).fetchone()
    return row[0]


def publication_import(conn, path, apply):
    """Attach reviewed publication references only to matching official headline observations."""
    import csv
    from urllib.parse import urlsplit

    from pipeline.forecasting.experiments import INDICATORS

    with open(path, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        if reader.fieldnames != [
            "indicator",
            "period",
            "value",
            "published_at",
            "classification",
            "next_release",
            "document_url",
        ]:
            raise ValidationError("Invalid release register schema")
        rows = list(reader)
    if not rows:
        raise ValidationError("Empty register")
    seen = set()
    for row in rows:
        key = row["indicator"].lower()
        code = INDICATORS[key]
        d = date.fromisoformat(row["period"])
        ts = datetime.fromisoformat(row["published_at"])
        val = Decimal(row["value"])
        url = urlsplit(row["document_url"])
        nxt = date.fromisoformat(row["next_release"]) if row["next_release"] else None
        domain = "eaindustry.nic.in" if key == "wpi" else "mospi.gov.in"
        if (
            None in row
            or not val.is_finite()
            or val <= 0
            or ts.utcoffset() is None
            or ts > datetime.now(UTC)
            or d.day != 1
            or (key == "gdp" and d.month not in (1, 4, 7, 10))
            or ts.date().replace(day=1) <= d
            or (key == "gdp" and (ts.year - d.year) * 12 + ts.month - d.month < 3)
            or url.scheme != "https"
            or url.netloc not in (domain, "www." + domain)
            or url.query
            or url.fragment
            or not url.path.lower().endswith(".pdf")
            or (nxt and nxt <= ts.date())
            or (code, d, ts) in seen
            or row["classification"] not in ("provisional", "quarterly", "quick", "revised", "final")
        ):
            raise ValidationError("Invalid release reference")
        seen.add((code, d, ts))
        match = conn.execute(
            """SELECT o.id FROM observations o JOIN series s ON s.id=o.series_id
            JOIN releases r ON r.id=o.release_id WHERE s.code=%s AND o.period_date=%s AND o.value=%s
            AND r.retrieved_at>=%s AND r.release_key !~* '^synthetic'
            AND EXISTS (SELECT 1 FROM source_artifacts a WHERE a.release_id=r.id AND a.request_url LIKE 'https://api.mospi.gov.in/%%')
            ORDER BY r.retrieved_at,r.id LIMIT 1""",
            (code, d, val, ts),
        ).fetchone()
        if not match:
            raise ValidationError("No matching archived observation")
        existing = conn.execute(
            "SELECT classification,document_url,next_release FROM publication_evidence "
            "WHERE observation_id=%s AND published_at=%s",
            (match[0], ts),
        ).fetchone()
        if existing and existing != (row["classification"], row["document_url"], nxt):
            raise ValidationError("Conflicting publication metadata")
        if apply:
            conn.execute(
                """INSERT INTO publication_evidence VALUES (%s,%s,%s,%s,%s)
              ON CONFLICT DO NOTHING""",
                (match[0], ts, row["classification"], row["document_url"], nxt),
            )
    return len(rows)


def run(argv: list[str] | None = None, client: MospiClient | None = None, today: date | None = None) -> int:
    p = argparse.ArgumentParser(prog="python -m pipeline.ingest.monitor", description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)  # fmt: skip
    p.add_argument(
        "--publications", help="Validate a reviewed local CSV of publication references instead of fetching"
    )
    p.add_argument("--apply", action="store_true", help="store new/revised snapshots (default: dry run)")
    p.add_argument(
        "--only",
        action="append",
        default=[],
        metavar="TARGET",
        help=f"one of: {', '.join(t.key for t in TARGETS)}",
    )
    p.add_argument(
        "--years-back", type=int, default=1, help="also re-check this many previous years (revisions)"
    )
    p.add_argument("--delay", type=float, default=0.5)
    p.add_argument("--trigger", choices=("manual", "scheduled"), default="manual")
    p.add_argument("--allow-host", default=None)
    p.add_argument("--expect-release", help="Require the single normalized snapshot reviewed on staging")
    a = p.parse_args(argv)
    if a.expect_release is not None and (
        not a.expect_release or len(a.only) != 1 or not a.apply or a.publications
    ):
        p.error("--expect-release requires one --only target with --apply")


    unknown = [k for k in a.only if k not in {t.key for t in TARGETS}]
    if a.delay < 0 or unknown or a.years_back < 0 or a.years_back > 5:
        print(f"Error: unknown target(s) {unknown} or --years-back outside 0..5", file=sys.stderr)
        return 2
    url = database_url()
    if not url:
        print("Error: ARTHASENSE_DATABASE_URL is not set (see .env.example)", file=sys.stderr)
        return 2
    try:
        host = require_allowed_host(url, a.allow_host)
    except RemoteTargetRefused as exc:
        print(str(exc), file=sys.stderr)
        return 2

    if a.publications:
        try:
            require_allowed_host(url)
            with psycopg.connect(url, connect_timeout=5) as conn:
                conn.read_only = not a.apply
                n = publication_import(conn, a.publications, a.apply)
            print(f"Verified publication matches: {n}")
            return 0
        except (
            ArithmeticError,
            KeyError,
            AttributeError,
            TypeError,
            OSError,
            ValueError,
            RuntimeError,
            psycopg.Error,
        ) as exc:
            print(f"Register rejected: {type(exc).__name__}", file=sys.stderr)
            return 1
    today = today or datetime.now(UTC).date()
    years = list(range(today.year - a.years_back, today.year + 1))
    targets = [t for t in TARGETS if not a.only or t.key in a.only]
    own = client is None
    mospi = client or (make_recording_client() if a.apply else make_client())
    summary: dict[str, Any] = {
        "mode": "apply" if a.apply else "dry_run", "database_host": host,
        "started_at": datetime.now(UTC).isoformat(timespec="seconds"), "targets": [], "freshness": {},
    }  # fmt: skip
    exit_code = 0
    try:
        with psycopg.connect(url, connect_timeout=5, autocommit=True) as lock_conn:
            if a.apply:
                got = lock_conn.execute("SELECT pg_try_advisory_lock(hashtext(%s))", (LOCK_KEY,)).fetchone()[
                    0
                ]
                if not got:
                    print(json.dumps({**summary, "status": "skipped_locked"}, indent=2))
                    print("Another monitor run holds the lock; skipping.", file=sys.stderr)
                    return 3
            try:
                with psycopg.connect(url, connect_timeout=5) as conn:
                    conn.read_only = not a.apply
                    for t in targets:
                        # Run logging uses the autocommit connection, so a failed or rolled-back data
                        # transaction can never erase the record that the run happened.
                        run_id = _log_start(lock_conn, t, a, years) if a.apply else None
                        try:
                            rep = check_target(t, mospi, conn, years, a.delay, a.apply)
                            if a.expect_release and rep["stored_snapshots"] not in ([], [a.expect_release]):
                                raise ValidationError("Snapshot changed after review")
                            status = (
                                "failed"
                                if rep["failures"]
                                else ("success" if rep["stored_snapshots"] else "no_change")
                            )
                            if rep["failures"]:
                                exit_code = 1
                            if a.apply:
                                if rep["failures"]:
                                    conn.rollback()
                                    rep["stored_snapshots"] = []
                                else:
                                    conn.commit()
                                _log_finish(lock_conn, run_id, status, rep)
                            else:
                                conn.rollback()
                        except Exception as exc:  # noqa: BLE001 - one broken target must not stop the others
                            conn.rollback()
                            rep = {
                                "target": t.key,
                                "failures": [
                                    "integrity check failed"
                                    if "integrity check failed" in str(exc).lower()
                                    else type(exc).__name__
                                ],
                            }
                            exit_code = 1
                            if a.apply:
                                _log_finish(lock_conn, run_id, "failed", rep)
                        summary["targets"].append(rep)
                    rows = conn.execute(
                        "SELECT indicator, expected_lag_months, grace_days FROM freshness_policy"
                    ).fetchall()
                    pol = {r[0]: (r[1], r[2]) for r in rows}
                    for ind, (lag, grace) in pol.items():
                        summary["freshness"][ind] = freshness(latest_periods(conn, ind), today, lag, grace)
                    conn.rollback()
            finally:
                if a.apply:
                    lock_conn.execute("SELECT pg_advisory_unlock(hashtext(%s))", (LOCK_KEY,))
    except psycopg.Error as exc:
        print(f"Database error: {type(exc).__name__}", file=sys.stderr)
        return 1
    finally:
        if own:
            mospi.close()
    summary["finished_at"] = datetime.now(UTC).isoformat(timespec="seconds")
    summary["stale"] = sorted(k for k, v in summary["freshness"].items() if v["status"] != "current")
    print(json.dumps(summary, indent=2, default=str))
    return exit_code


def _log_start(conn: psycopg.Connection, t: Target, a: argparse.Namespace, years: list[int]) -> int:
    row = conn.execute(
        """INSERT INTO ingestion_runs (indicator, mode, trigger, base_year, year_from, year_to)
           VALUES (%s, 'apply', %s, %s, %s, %s) RETURNING id""",
        (t.key, a.trigger, t.base_year, years[0], years[-1]),
    ).fetchone()
    return row[0]


def _log_finish(conn: psycopg.Connection, run_id: int | None, status: str, rep: dict[str, Any]) -> None:
    if run_id is None:
        return
    conn.execute(
        """UPDATE ingestion_runs SET status = %s, finished_at = now(), records_fetched = %s, rows_new = %s,
               rows_unchanged = %s, rows_revised = %s, rows_rejected = %s, error = %s, details = %s
         WHERE id = %s""",
        (
            status, rep.get("fetched"), rep.get("new"), rep.get("unchanged"), rep.get("revised"),
            rep.get("rejected"), "; ".join(rep.get("failures", []))[:2000] or None,
            json.dumps({"stored_snapshots": rep.get("stored_snapshots", [])}),
            run_id,
        ),
    )  # fmt: skip
    for c in rep.get("checks", []):
        conn.execute(
            """INSERT INTO quality_checks (run_id, series_id, check_name, status, message, details)
               VALUES (%s, (SELECT id FROM series WHERE code = %s), %s, %s, %s, %s)""",
            (run_id, c["series"], c["name"], c["status"], c["message"], json.dumps({"year": c["year"]})),
        )


if __name__ == "__main__":
    raise SystemExit(run())
