"""Public observation fixtures only. No live connection or database updates."""

import json
import sqlite3

import pytest

from pipeline.ingest import components as c


@pytest.mark.parametrize("code", ["cpi", "gdp", "wpi"])
def test_replay_and_invalid_observations(code):
    rows = c.baseline(code)
    assert len(c.validated(code, rows, rows)) == len(rows)
    for bad in (
        rows[1:],
        rows + [rows[0]],
        [{**rows[0], "value": float("nan")}, *rows[1:]],
        [{**rows[0], "n": -1}, *rows[1:]],
    ):
        with pytest.raises(ValueError):
            c.validated(code, bad, rows)


def test_revisions_and_failed_download(tmp_path, monkeypatch):
    monkeypatch.setattr(c, "HOME", tmp_path)
    rows = c.baseline("gdp")
    monkeypatch.setattr(c, "import_rows", lambda *_: rows)
    assert c.update("gdp", 2026)["new"] == 0
    path = tmp_path / "gdp" / "active.json"
    assert json.loads(path.read_bytes())["updated"] is None
    row = next(r for r in rows if r["group"] == "Nominal")
    before = row["value"]
    row["value"] += 1
    assert c.update("gdp", 2026)["revised"] == 1
    assert c.update("gdp", 2026)["revised"] == 0

    def fail(*_):
        raise TimeoutError()

    monkeypatch.setattr(c, "import_rows", fail)
    assert c.update("gdp", 2026)["failures"]
    active = json.loads(path.read_bytes())
    assert len(active["revisions"]) == 1
    assert active["revisions"][0]["old"] == before
    assert active["error"] and active["updated"]
    assert list(path.parent.glob("*-snapshot.json"))


def test_refresh_conflict(tmp_path, monkeypatch):
    monkeypatch.setattr(c, "HOME", tmp_path)
    with sqlite3.connect(tmp_path / "runs.sqlite") as db:
        db.execute("BEGIN IMMEDIATE")
        assert c.run()["status"] == "busy"


@pytest.mark.parametrize(
    ("k", "v"), [("unit", "USD"), ("frequency", "Monthly"), ("base_year", "2011-12"), ("quarter", "Q5")]
)
def test_nas_contract(monkeypatch, k, v):
    data = dict(unit="₹ Crore", frequency="Quarterly", base_year="2022-23", quarter="Q1", series="Current")
    data[k] = v
    monkeypatch.setattr(c, "pages", lambda _: [(data, "")])
    with pytest.raises(ValueError):
        list(c.import_rows("gdp", 2026))


def test_nas_accepts_official_rupee_unit(monkeypatch):
    data = dict(
        unit="\u20b9 Crore",
        frequency="Quarterly",
        base_year="2022-23",
        quarter="Q1",
        year="2026-27",
        series="Current",
        indicator="Gross Value Added",
        constant_price="100",
        current_price="110",
    )
    monkeypatch.setattr(c, "pages", lambda _: [(data, "")])
    assert next(c.import_rows("gdp", 2026))["value"] == 100


def test_wpi_headers(monkeypatch, tmp_path):
    file = tmp_path / "index"
    file.write_text("indx_download_2223/wpi_monthly_index_202612.xlsx")
    monkeypatch.setattr(c, "fetch", lambda _: file)
    monkeypatch.setattr(c, "workbook", lambda _: [["Level", "wrong"]])
    with pytest.raises(ValueError):
        list(c.wholesale())
