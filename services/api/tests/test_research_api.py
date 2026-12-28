from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.research import reconcile

issued = datetime(2026, 1, 1, tzinfo=UTC)
row = {"prediction": 110}


def event(day, kind="provisional", value=105):
    return dict(
        actual=value,
        classification=kind,
        publication=issued + timedelta(days=day) if day is not None else None,
    )


@pytest.mark.parametrize(
    "day,status", [(0, "excluded"), (-1, "excluded"), (1, "published"), (None, "unverified")]
)
def test_publication_boundaries(day, status):
    result = reconcile(row, [event(day)], issued)[0]
    assert result["status"] == status
    assert result["error"] == (5 if day == 1 else None)


def test_missing_first_and_repeated_revisions():
    assert reconcile(row, [], issued)[0]["status"] == "pending"
    update = event(3, "final", 114)
    assert reconcile(row, [update], issued)[0]["error"] is None
    events = [event(2), update, update]
    result = reconcile(row, events, issued)
    assert [r["error"] for r in result] == [5, -4]
    assert result == reconcile(row, events, issued)
    assert row == {"prediction": 110}
    assert all(r["error"] is None for r in reconcile(row, [event(-1), update], issued))


@pytest.mark.parametrize("route", ["history", "evidence"])
def test_unknown_indicator(route):
    assert TestClient(app).get("/api/v1/research/bad/" + route).status_code == 422


def test_public_links_omit_unreviewed_parameters():
    from app.research import public_source

    assert public_source("https://api.mospi.gov.in/api/cpi/getCPIData?year=2020&extra=x#ref").endswith(
        "?year=2020"
    )
    with pytest.raises(ValueError):
        public_source("https://example.invalid/api/test")


def test_already_captured_target_is_excluded_even_without_first_publication():
    earlier = dict(event(None), captured=issued - timedelta(days=2))
    assert all(p["status"] == "excluded" for p in reconcile(row, [earlier, event(3)], issued))


@pytest.mark.parametrize("query", ["limit=0", "limit=301", "before=0", "before=9223372036854775808"])
def test_invalid_evidence_page(query):
    assert TestClient(app).get("/api/v1/research/cpi/evidence?" + query).status_code == 422


def test_durable_reconciliation_keeps_first_and_revision(tmp_path):
    import json

    from app.reconcile import save_event

    results = reconcile(row, [event(1), event(3, "final", 114)], issued)
    for point in results:
        record = json.loads(json.dumps(point, default=str))
        assert save_event(tmp_path, record)
        assert not save_event(tmp_path, record)
    files = list(tmp_path.glob("*.json"))
    assert len(files) == 2
    outcomes = [json.loads(f.read_text()) for f in files]
    assert {o["event"]["error"] for o in outcomes} == {5, -4}
    assert all(o["evaluated_at"] for o in outcomes)
