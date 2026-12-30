"""Test-only future releases. No connection to the local evidence database."""

import json
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from app.reconcile import assessment, save_event
from app.research import reconcile
from pipeline.forecasting.experiments import backtest_records, forecast_record
from pipeline.research.loader import build_series


def test_candidate_replay_and_revision(tmp_path):
    issue = datetime(2026, 1, 7, tzinfo=UTC)
    rows = [
        (date(2022 + k // 12, k % 12 + 1, 1), Decimal(100 + k), "fixture", issue - timedelta(days=1))
        for k in range(48)
    ]
    series = build_series(("test.series.index", "TEST", "2022-23", "index", "India"), rows)
    test = backtest_records(series, "iip", "naive", (1,), initial_train=18, config_set="v4")[0]
    forecast = forecast_record(series, "iip", "naive", 1, config_set="v4")
    assert test.n_origins >= 12 and test.dataset_fingerprint == forecast.dataset_fingerprint
    prediction = forecast.rows[0]["point"]
    assert prediction == 147
    frozen = dict(prediction=prediction, target=forecast.rows[0]["target_date"])
    assert reconcile(frozen, [], issue)[0]["status"] == "pending"
    events = [
        dict(
            publication=issue + timedelta(days=40 + i * 30),
            classification=label,
            actual=148 + i,
            release="fixture-" + label,
        )
        for i, label in enumerate(["quick", "revised"])
    ]
    for iteration in range(2):
        results = reconcile(frozen, events, issue)
        assert [p["status"] for p in results] == ["published", "revised"]
        for i, point in enumerate(results):
            report = assessment(point)
            assert report["absolute"] == 1 + i and report["squared"] == (i + 1) ** 2
            payload = json.loads(json.dumps({"point": point, "assessment": report}, default=str))
            assert save_event(tmp_path, payload) == (iteration == 0)
    assert len(list(tmp_path.glob("*.json"))) == 2
    assert forecast.rows[0]["point"] == 147
