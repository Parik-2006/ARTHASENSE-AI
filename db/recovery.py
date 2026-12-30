"""Local backup and restore rehearsal. Never restores into an existing database."""

import argparse
import hashlib
import json
import os
import shutil
import subprocess
from datetime import UTC, datetime
from pathlib import Path

import psycopg
from psycopg import sql
from psycopg.conninfo import conninfo_to_dict


def inventory(conn):
    """Hash all public base tables using a consistent snapshot and stable JSON ordering."""
    result = {}
    for (name,) in conn.execute(
        "select table_name from information_schema.tables "
        "where table_schema='public' and table_type='BASE TABLE' order by 1"
    ).fetchall():
        query = sql.SQL(
            'select to_jsonb(t)::text from public.{} t order by to_jsonb(t)::text collate "C"'
        ).format(sql.Identifier(name))
        rows = conn.execute(query).fetchall()
        result[name] = {
            "count": len(rows),
            "sha256": hashlib.sha256(json.dumps(rows, ensure_ascii=False).encode()).hexdigest(),
        }
    return result


def snapshot(url):
    with psycopg.connect(url) as conn:
        conn.execute("set transaction isolation level repeatable read read only")
        conn.execute("set local time zone 'UTC'")
        return {
            "tables": inventory(conn),
            "migration": conn.execute("select max(version) from schema_migrations").fetchone()[0],
            "outcomes": dict(
                conn.execute("select status,count(*) from prospective_outcomes group by 1").fetchall()
            ),
            "invalid_constraints": conn.execute(
                "select count(*) from pg_constraint where contype='f' and not convalidated"
            ).fetchone()[0],
        }


def local_config(url, port, database):
    cfg = conninfo_to_dict(url)
    if (cfg.get("host"), cfg.get("port"), cfg.get("dbname")) != ("127.0.0.1", port, database):
        raise ValueError("Unexpected recovery endpoint")
    if set(cfg) - {"host", "port", "user", "password", "dbname"}:
        raise ValueError("Use direct local connections")
    return cfg


def invoke(binary, cfg, *args):
    tool = shutil.which(binary, path=os.environ.get("PG_BIN") or os.environ.get("PATH"))
    if not tool:
        raise RuntimeError("Set PG_BIN to the PostgreSQL bin directory")
    subprocess.run(
        [tool, "-h", cfg["host"], "-p", cfg["port"], "-U", cfg["user"], "-w", *args],
        env={**os.environ, "PGPASSWORD": cfg["password"]},
        check=True,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--restore-test", action="store_true")
    args = parser.parse_args()
    path = args.directory.resolve()
    if path.is_relative_to(Path(__file__).resolve().parents[1]):
        parser.error("Choose a private directory outside the repository")
    dump = path / "snapshot.dump"
    manifest = path / "manifest.json"
    if args.restore_test:
        url = os.environ["ARTHA_RESTORE_URL"]
        cfg = local_config(url, "55439", "artha_rehearsal")
        expected = json.loads(manifest.read_text(encoding="utf8"))
        if hashlib.sha256(dump.read_bytes()).hexdigest() != expected["sha256"]:
            raise ValueError("Backup checksum mismatch")
        invoke("createdb", cfg, "-T", "template0", cfg["dbname"])
        invoke("pg_restore", cfg, "-d", cfg["dbname"], "-O", "-x", "-1", str(dump))
        if snapshot(url) != expected["snapshot"]:
            raise ValueError("Restore verification failed")
        print("Isolated restore matches backup")
        return
    url = os.environ["ARTHASENSE_DATABASE_URL"]
    cfg = local_config(url, "55432", "artha_official")
    path.mkdir(parents=True, exist_ok=False)
    before = snapshot(url)
    with psycopg.connect(url) as conn:
        version = conn.info.server_version
    invoke("pg_dump", cfg, "-Fc", "-f", str(dump), cfg["dbname"])
    if snapshot(url) != before:
        raise ValueError("Database changed during backup. Repeat with an idle source.")
    manifest.write_text(
        json.dumps(
            {
                "timestamp": datetime.now(UTC).isoformat(),
                "server_version": version,
                "sha256": hashlib.sha256(dump.read_bytes()).hexdigest(),
                "snapshot": before,
            },
            indent=2,
        ),
        encoding="utf8",
    )
    print("Backup complete")


if __name__ == "__main__":
    main()
