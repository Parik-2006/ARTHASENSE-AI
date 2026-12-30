from datetime import datetime, timedelta

import pytest

from db.recovery import local_config
from pipeline.ingest.schedule import ACTIVE, IST, due, tick


def test_calendar():
    now = datetime(2026, 12, 28, 18, tzinfo=IST)
    assert set(ACTIVE) == {"CPI", "GDP", "WPI", "IIP"}
    assert due(now, (now - timedelta(hours=1), "unchanged", 0), now.date(), 72)
    assert not due(now, (now, "unchanged", 0), now.date(), 72)
    assert not due(now, (now - timedelta(hours=2), "error", 3), None, 72)


def test_tick_restart_and_backoff(tmp_path):
    state = tmp_path / "jobs.sqlite"
    now = datetime(2026, 12, 28, 18, tzinfo=IST)

    def send(t, check):
        return tick(state, {}, {"IIP": 72}, now + timedelta(hours=t), check)["IIP"]["status"]

    assert send(0, lambda _: {"failures": ["timeout"]}) == "error"
    assert send(1, lambda _: pytest.fail()) == "deferred"
    assert send(2, lambda _: {"new": 10}) == "update"
    assert send(30, lambda _: pytest.fail()) == "deferred"
    assert send(74, lambda _: {}) == "unchanged"


def test_recovery_refuses_wrong_endpoint():
    with pytest.raises(ValueError):
        local_config("host=127.0.0.1 port=55432 dbname=artha_official", "55439", "artha_rehearsal")
