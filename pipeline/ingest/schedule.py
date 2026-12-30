"""Restart-safe one-shot coordinator. Preview only, never starts a daemon or imports records."""

import argparse
import contextlib
import io
import json
import sqlite3
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import psycopg

from db.recovery import local_config
from pipeline.ingest.config import database_url
from pipeline.ingest.monitor import TARGETS, run

IST = ZoneInfo("Asia/Kolkata")
ACTIVE = {t.indicator: t.key for t in TARGETS if t.last_year is None and t.base_year != "2011-12"}


def due(now, last, scheduled, hours):
    """A verified publication date permits an extra check after the release window."""
    if not last:
        return True
    when, status, attempts = last
    if status == "error":
        return now >= when + timedelta(hours=min(24, 2 ** min(attempts, 5)))
    if status == "update":
        return now >= when + timedelta(hours=hours)
    if scheduled:
        window = datetime.combine(scheduled, datetime.min.time(), IST) + timedelta(hours=18)
        if when < window <= now:
            return True
    return now >= when + timedelta(hours=hours)


def tick(file, calendar, intervals, now, check):
    file.parent.mkdir(exist_ok=True, parents=True)
    with contextlib.closing(sqlite3.connect(file, timeout=0)) as state:
        state.execute(
            "CREATE TABLE IF NOT EXISTS runs(code TEXT, checked TEXT, status TEXT, "
            "attempts INTEGER, details TEXT)"
        )
        results = {}
        for code, hours in intervals.items():
            with state:
                state.execute("BEGIN IMMEDIATE")
                row = state.execute(
                    "SELECT checked,status,attempts FROM runs WHERE code=? ORDER BY rowid DESC LIMIT 1",
                    (code,),
                ).fetchone()
                last = (datetime.fromisoformat(row[0]), row[1], row[2]) if row else None
                if not due(now, last, calendar.get(code), hours):
                    results[code] = {"status": "deferred", "last": row}
                    continue
                try:
                    item = check(ACTIVE[code])
                    status = (
                        "error"
                        if item.get("failures")
                        else "update"
                        if item.get("new") or item.get("revised")
                        else "unchanged"
                    )
                except (ValueError, RuntimeError, KeyError, OSError, psycopg.Error) as exc:
                    status, item = "error", {"failures": [type(exc).__name__]}
                counts = {k: item.get(k, 0) for k in ("new", "revised", "unchanged", "rejected")}
                attempts = (row[2] if row else 0) + 1 if status == "error" else 0
                state.execute(
                    "INSERT INTO runs VALUES (?,?,?,?,?)",
                    (code, now.isoformat(), status, attempts, json.dumps(counts)),
                )
                results[code] = {"status": status, **counts}
    return results


def preview(target):
    log = io.StringIO()
    with contextlib.redirect_stdout(log):
        rc = run(["--only", target, "--years-back", "0"])
    if rc:
        raise RuntimeError("source check failed")
    return json.loads(log.getvalue())["targets"][0]


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--state", type=Path, required=True)
    p.add_argument("--interval", action="append", default=[], metavar="CPI=72")
    p.add_argument("--history", action="store_true")
    args = p.parse_args()
    intervals = {k: 72 for k in ACTIVE}
    for token in args.interval:
        code, _, value = token.partition("=")
        if code not in ACTIVE or not value.isdigit() or not 24 <= int(value) <= 744:
            p.error("Use an active indicator and an interval from 24 to 744 hours")
        intervals[code] = int(value)
    if args.history:
        with contextlib.closing(sqlite3.connect(args.state.resolve().as_uri() + "?mode=ro", uri=True)) as db:
            print(json.dumps(db.execute("select * from runs order by rowid desc limit 100").fetchall()))
        return 0
    url = database_url()
    local_config(url, "55432", "artha_official")
    with psycopg.connect(url) as c:
        c.read_only = True
        calendar = dict(c.execute("select indicator,next_release from headline_provenance").fetchall())
    try:
        result = tick(args.state, calendar, intervals, datetime.now(IST), preview)
    except sqlite3.OperationalError as exc:
        if exc.sqlite_errorcode != sqlite3.SQLITE_BUSY:
            raise
        print("Scheduler busy")
        return 3
    print(json.dumps(result, indent=2))
    return int(any(x["status"] == "error" for x in result.values()))


if __name__ == "__main__":
    raise SystemExit(main())
