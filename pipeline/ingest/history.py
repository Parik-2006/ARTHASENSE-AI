# ruff: noqa: E501
"""Bounded, resumable multi-year ingestion for CPI, WPI and IIP.

    python -m pipeline.ingest.history wpi --start-year 2023 --end-year 2026 --dry-run
    python -m pipeline.ingest.history iip --start-year 2023 --end-year 2026 --resume
    python -m pipeline.ingest.history cpi --series Back --start-year 2013 --end-year 2024 --resume

Loads ONE YEAR AT A TIME. Each year is fetched, validated and stored in its own transaction as its
own release, so a failure never leaves a half-written year. Years already stored are skipped with
--resume, and re-running is idempotent. Nothing is downloaded unless you give an explicit range.
Extra options (--base-year, --sectors, --series) are the same as for the single-indicator commands.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
import time
from datetime import UTC, datetime
from pathlib import Path
from urllib.parse import urlencode

import psycopg

from pipeline.ingest import cpi, cpi_legacy, iip, wpi
from pipeline.ingest.common import FetchError, ValidationError
from pipeline.ingest.config import database_url
from pipeline.ingest.evidence import DEFAULT_DIR, Captured, attach_evidence, make_recording_client
from pipeline.ingest.runner import Ingester, fetch_range, make_client
from pipeline.ingest.safety import RemoteTargetRefused, require_allowed_host
from pipeline.ingest.store_common import release_exists
from pipeline.sources.mospi import MospiClient

INGESTERS: dict[str, Ingester] = {
    "cpi": cpi.INGESTER,
    "cpi2012": cpi_legacy.INGESTER,
    "wpi": wpi.INGESTER,
    "iip": iip.INGESTER,
}
MAX_HISTORY_YEARS = 20


def read_archive(path: Path, digest: str, indicator: str, year: int):
    """Replay one approved, complete eSankhyiki JSON page with its audit sidecar."""
    from pipeline.sources.mospi import BASE_URL, ENDPOINTS

    try:
        meta = json.loads(path.read_bytes())
        request = meta["request"]
        endpoint = {"cpi": "cpi_2024", "iip": "iip", "wpi": "wpi", "cpi2012": "cpi_group_legacy"}[indicator]
        if (
            meta["http_status"] != 200
            or request["url"] != BASE_URL + ENDPOINTS[endpoint]
            or meta["actual_type"] != "application/json"
            or int(request["params"]["year"]) != year
            or len(digest) != 64
            or not all(c in "abcdef0123456789" for c in digest)
            or meta["raw_sha256"] != digest
        ):
            raise ValidationError("Invalid source metadata")
        raw = (path.parent.parent / "raw" / digest).read_bytes()
        if hashlib.sha256(raw).hexdigest() != digest:
            raise ValidationError("Archive checksum mismatch")
        data = json.loads(raw)
        rows = data["data"]
        at = datetime.fromisoformat(meta["retrieved_at"])
        if (
            not rows
            or not isinstance(rows, list)
            or any(not isinstance(r, dict) for r in rows)
            or (
                len(rows) != data["meta_data"]["totalRecords"]
                or len(rows) != meta["records_returned"]
                or at.utcoffset() is None
                or at > datetime.now(UTC)
            )
        ):
            raise ValidationError("Incomplete source snapshot")
        if year > at.year or any(int(r["year"]) != year for r in rows):
            raise ValidationError("Archive year mismatch")
        params = request["params"]
        if any(
            k
            not in {
                "base_year",
                "series",
                "year",
                "state_code",
                "sector_code",
                "division_code",
                "group_code",
                "major_group_code",
                "limit",
                "page",
                "frequency",
                "type",
                "category_code",
            }
            for k in params
        ):
            raise ValidationError("Unexpected request fields")
        return (
            rows,
            Captured(request["url"] + "?" + urlencode(params), 200, "application/json", len(raw), digest, at),
            raw,
        )
    except (ValueError, KeyError, TypeError, OSError, AttributeError) as e:
        raise ValidationError("Invalid archive or metadata") from e


def run(argv: list[str] | None = None, client: MospiClient | None = None) -> int:
    top = argparse.ArgumentParser(prog="python -m pipeline.ingest.history", description=__doc__,
                                  formatter_class=argparse.RawDescriptionHelpFormatter)  # fmt: skip
    top.add_argument("indicator", choices=sorted(INGESTERS))
    first, rest = top.parse_known_args(argv)
    ing = INGESTERS[first.indicator]
    p = argparse.ArgumentParser(prog=f"history {first.indicator}")
    p.add_argument("--start-year", type=int, required=True)
    p.add_argument("--end-year", type=int, required=True)
    p.add_argument("--dry-run", action="store_true", help="fetch and validate every year; DB untouched")
    p.add_argument("--resume", action="store_true", help="skip years whose snapshot is already stored")
    p.add_argument("--delay", type=float, default=0.5)
    p.add_argument("--allow-host", default=None, help="comma list of DB hosts accepted (default: local only)")
    p.add_argument("--archive-meta", type=Path)
    p.add_argument("--sha256")
    ing.add_args(p)
    a = p.parse_args(rest)

    if bool(a.archive_meta) != bool(a.sha256) or (
        a.archive_meta and (a.start_year != a.end_year or a.resume or a.allow_host)
    ):
        p.error("Use --archive-meta with --sha256 for one local year, without --resume")
    last = datetime.now(UTC).year
    lo = ing.first_year(a)
    if not (lo <= a.start_year <= a.end_year <= last):
        print(f"Error: years must satisfy {lo} <= start <= end <= {last}", file=sys.stderr)
        return 2
    if a.end_year - a.start_year + 1 > MAX_HISTORY_YEARS:
        print(f"Error: at most {MAX_HISTORY_YEARS} years per run", file=sys.stderr)
        return 2
    url = None
    if not a.dry_run:
        url = database_url()
        if not url:
            print("Error: ARTHASENSE_DATABASE_URL is not set (see .env.example)", file=sys.stderr)
            return 2
        try:
            require_allowed_host(url, a.allow_host)
        except RemoteTargetRefused as exc:
            print(str(exc), file=sys.stderr)
            return 2

    print(
        f"ArthaSense AI - {ing.name} history {a.start_year}-{a.end_year}"
        + ("  [dry run]" if a.dry_run else "")
    )
    for line in ing.header(a):
        print(line)
    own = client is None
    mospi = client or (make_client() if a.dry_run else make_recording_client())
    done = skipped = 0
    try:
        for year in range(a.start_year, a.end_year + 1):
            if a.resume and url:
                with psycopg.connect(url, connect_timeout=5) as conn:
                    if release_exists(conn, ing.source_code, ing.key_prefix(year, year, a)):
                        print(f"{year}: skipped (already stored)")
                        skipped += 1
                        continue
            if done or skipped:
                time.sleep(a.delay)
            try:
                if hasattr(mospi, "take"):
                    mospi.take()
                if a.archive_meta:
                    rows, item, raw = read_archive(a.archive_meta, a.sha256, first.indicator, year)
                    records = ing.validate(rows, year, year, a)
                    fetched, at = len(rows), item.retrieved_at
                    if not a.dry_run:
                        location = DEFAULT_DIR / "raw" / item.sha256
                        location.parent.mkdir(exist_ok=True, parents=True)
                        if not location.exists():
                            location.write_bytes(raw)
                        if location.read_bytes() != raw:
                            raise ValidationError("Archive collision")
                else:
                    records, fetched, at = fetch_range(ing, mospi, year, year, a.delay, a)
                line = f"{year}: fetched {fetched}, validated {len(records)}"
                if a.dry_run:
                    print(line + " (dry run)")
                else:
                    with psycopg.connect(url, connect_timeout=5) as conn:
                        st = ing.store(conn, records, year, year, at, a)
                        if a.archive_meta:
                            attach_evidence(conn, st.release_key, [item])
                        elif hasattr(mospi, "take"):
                            attach_evidence(conn, st.release_key, mospi.take())
                    counts = f"inserted {st.inserted}, unchanged {st.unchanged}"
                    print(f"{line}, {counts}, skipped missing {st.skipped_missing}")
                done += 1
            except (FetchError, ValidationError) as exc:
                print(f"{year}: FAILED ({exc})", file=sys.stderr)
                print(
                    f"Status: FAILED after {done} year(s) done; re-run with --resume to continue",
                    file=sys.stderr,
                )
                return 1
            except psycopg.Error as exc:
                print(f"{year}: FAILED (database error: {type(exc).__name__})", file=sys.stderr)
                return 1
    finally:
        if own:
            mospi.close()
    print(f"Years processed: {done}, skipped: {skipped}")
    print("Status: SUCCESS" + (" (dry run)" if a.dry_run else ""))
    return 0


if __name__ == "__main__":
    raise SystemExit(run())
