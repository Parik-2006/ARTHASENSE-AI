"""No network or database needed for scheduler regression checks."""

from datetime import datetime, timedelta
from unittest.mock import patch

import pytest

from tools import weekly

MONDAY = datetime(2026, 12, 28, 7, tzinfo=weekly.IST)


def test_monday_ist():
    assert weekly.next_run(MONDAY - timedelta(seconds=1)) == MONDAY
    assert weekly.next_run(MONDAY) == MONDAY + timedelta(days=7)


def test_keep_dated_copy_on_outage(tmp_path):
    previous = tmp_path / "weekly.json"
    previous.write_text("old", encoding="utf8")
    with (
        patch.object(weekly, "DEST", previous),
        patch.object(weekly, "urlopen", side_effect=OSError),
        pytest.raises(OSError),
    ):
        weekly.refresh()
    assert previous.read_text(encoding="utf8") == "old"


def test_feed_selection():
    def item(title, day, host="www.rbi.org.in"):
        link = f"https://{host}/scripts/BS_PressReleaseDisplay.aspx?prid={day}"
        return (
            f"<item><title>{title}</title><link>{link}</link>"
            f"<pubDate>{day} Dec 2026 06:00:00</pubDate></item>"
        )

    good = item("Trade in services", 27)
    body = good + good + item("Bank penalty", 26) + item("Consumer confidence survey", 29)
    body += item("Lending and deposit rates", 19) + item(
        "Ways and means advances to state", "23", "example.org"
    )
    feed = f"<rss><channel>{body}</channel></rss>"
    result = weekly.collect(feed, MONDAY, lambda _: True)
    assert [x["date"] for x in result] == ["2026-12-27"]
    assert not weekly.collect(feed, MONDAY, lambda _: False)
