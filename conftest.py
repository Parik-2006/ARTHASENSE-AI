"""Shared fixtures. Integration tests use ARTHASENSE_TEST_DATABASE_URL only, never the dev DB."""

import os

import psycopg
import pytest
from psycopg.conninfo import conninfo_to_dict


def reset_test_database(url: str) -> None:
    """Verify an independently provisioned disposable database on the very session being reset."""
    from pipeline.ingest.safety import require_allowed_host

    try:
        require_allowed_host(url)
        info = conninfo_to_dict(url)
    except (RuntimeError, psycopg.Error, ValueError):
        raise RuntimeError("refusing to wipe an ambiguous test target") from None
    if (
        info.get("dbname") != "arthasense_test"
        or info.get("user") != "artha_test"
        or not info.get("port")
        or os.getenv("ARTHASENSE_TEST_DATABASE_URL") != url
        or url == os.getenv("ARTHASENSE_DATABASE_URL")
    ):
        raise RuntimeError("refusing to wipe an unverified test target")
    with psycopg.connect(url, connect_timeout=5) as conn:
        verified = conn.execute("""
            SELECT current_database()='arthasense_test' AND current_user='artha_test'
              AND session_user=current_user AND NOT r.rolsuper AND NOT r.rolcreaterole
              AND d.datdba=r.oid AND shobj_description(d.oid,'pg_database')='arthasense:disposable:v1'
            FROM pg_database d JOIN pg_roles r ON r.rolname=current_user WHERE d.datname=current_database()
        """).fetchone()
        if verified != (True,):
            raise RuntimeError("refusing to wipe database without verified disposable identity")
        conn.execute("DROP SCHEMA public CASCADE")
        conn.execute("CREATE SCHEMA public")


@pytest.fixture
def migrated_db_url() -> str:
    """A freshly wiped and fully migrated test database."""
    from db.migrate import migrate

    url = os.environ.get("ARTHASENSE_TEST_DATABASE_URL")
    if not url:
        pytest.skip("ARTHASENSE_TEST_DATABASE_URL not set")
    reset_test_database(url)
    migrate(url)
    return url
