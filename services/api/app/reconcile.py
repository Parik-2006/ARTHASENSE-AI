"""Local read-only reconciliation. Run with python -m app.reconcile from services/api.

By default only report counts. --record archives each distinct outcome under
data/exports/prospective. HTTP handlers never touch this archive.
"""

import argparse
import hashlib
import json
import os
import tempfile
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path

from psycopg.conninfo import conninfo_to_dict
from psycopg.rows import dict_row

from app.config import get_settings
from app.db import connect
from app.research import CURRENT, evidence

ARCHIVE = Path(__file__).resolve().parents[3] / "data" / "exports" / "prospective"


def save_event(directory: Path, event: dict) -> bool:
    """Create a content-addressed record atomically. Existing results are never replaced."""
    payload = json.dumps(event, sort_keys=True, allow_nan=False, separators=(",", ":"))
    digest = hashlib.sha256(payload.encode()).hexdigest()
    directory.mkdir(parents=True, exist_ok=True)
    target = directory / (digest + ".json")
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf8", dir=directory, delete=False) as file:
        temp = Path(file.name)
        json.dump({"evaluated_at": datetime.now(UTC).isoformat(), "event": event}, file, allow_nan=False)
        file.flush()
        os.fsync(file.fileno())
    try:
        os.link(temp, target)
        return True
    except FileExistsError:
        if json.loads(target.read_text(encoding="utf8"))["event"] != event:
            raise ValueError("Archived outcome differs from expected content") from None
        return False
    finally:
        temp.unlink(missing_ok=True)


def assessment(point):
    """Evaluate one verified publication. Never pool distinct models as independent targets."""
    if point["status"] not in {"published", "revised"} or point["error"] is None:
        return None
    if not point["release"] or not point["publication"] or point["actual"] is None:
        return None
    error = point["error"]
    result = {"method": "forecast minus published level v1", "absolute": abs(error), "squared": error**2}
    for level in ("80", "95"):
        lo, hi = point.get("lo" + level), point.get("hi" + level)
        result["covered" + level] = lo <= point["actual"] <= hi if lo is not None and hi is not None else None
    return result


def outcomes(conn):
    for code, series in CURRENT.items():
        before = None
        while True:
            runs = evidence(conn, code, before=before, limit=100, issued_only=True)
            if not runs:
                break
            for run in runs:
                for point in run.rows:
                    yield {
                        "series": series,
                        "issue": run.model_dump(mode="json", exclude={"rows"}),
                        "outcome": point.model_dump(mode="json"),
                        "assessment": assessment(point.model_dump(mode="json")),
                        "reason": {
                            "excluded": "Target public or captured at or before issuance",
                            "unverified": "Missing publication or first-release evidence",
                            "pending": "No captured target",
                        }.get(point.status),
                    }
            before = runs[-1].id
            if len(runs) < 100:
                break


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--record", action="store_true")
    args = parser.parse_args()
    url = get_settings().database_url
    if not url or conninfo_to_dict(url).get("host") not in ("127.0.0.1", "::1"):
        raise SystemExit("Local database required")
    counts = Counter()
    saved = 0
    with connect(url) as conn:
        conn.read_only = True
        conn.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ")
        identity = conn.execute(
            """SELECT current_database(),inet_server_port(),shobj_description(oid,'pg_database')
            FROM pg_database WHERE datname=current_database()"""
        ).fetchone()
        if identity != ("artha_official", 55432, "arthasense:official:local:v1"):
            raise SystemExit("Unexpected local database")
        conn.row_factory = dict_row
        for item in outcomes(conn):
            status = item["outcome"]["status"]
            counts[status] += 1
            if args.record and item["assessment"] is not None:
                saved += save_event(ARCHIVE, item)
    print(json.dumps({"counts": counts, "new_records": saved}))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        raise SystemExit(f"Reconciliation failed ({type(exc).__name__})") from None
