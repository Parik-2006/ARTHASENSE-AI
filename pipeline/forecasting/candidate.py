"""Qualify a changed snapshot in the isolated recovery database, never the active application."""

import argparse
import json
import os

import psycopg

from db.recovery import local_config
from pipeline.forecasting.cli import cached_suite
from pipeline.forecasting.experiments import (
    V4_PRIMARY_SUITE,
    dataset_fingerprint,
    load_training,
    suite_records,
    v4_future_records,
)
from pipeline.forecasting.persistence import store_run


def trigger(latest, previous, approval):
    if previous is None:
        return "initial review" if approval == "initial" else None
    if latest > previous:
        return "new period"
    if latest == previous and approval in ("revision", "version"):
        return approval
    return None


def evaluate(conn, code, approval, expected):
    history = "current" if code == "gdp" else "linked"
    names = V4_PRIMARY_SUITE[code, history]
    locked = conn.execute(
        "select pg_try_advisory_xact_lock(hashtext(%s))", ("candidate/" + code,)
    ).fetchone()[0]
    if not locked:
        return {"status": "busy"}
    series = load_training(conn, code, history)
    fp = dataset_fingerprint(series)
    previous = conn.execute(
        """select max(training_cutoff) from forecast_runs f join series s on f.series_id=s.id
    where lower(s.indicator)=%s and kind='forecast' and f.status='completed'""",
        (code,),
    ).fetchone()[0]
    reason = trigger(series.periods[-1], previous, approval)
    plan = dict(
        environment="isolated candidate",
        indicator=code,
        history=history,
        cutoff=series.periods[-1],
        fingerprint=fp,
        reason=reason,
        observations=len(series),
    )
    if cached_suite(conn, series, 0, list(names)):
        return dict(plan, status="already evaluated")
    if not reason:
        return dict(plan, status="no approved change")
    if expected is None:
        return dict(plan, status="preview")
    if fp != expected:
        raise ValueError("Recheck the changed training snapshot")
    evaluations = [r for name in names for r in suite_records(series, code, name)]
    prospects, notes = v4_future_records(series, code, history, evaluations=evaluations)
    results = []
    for r in evaluations + prospects:
        if r.kind == "forecast":
            if any(row["target_date"] <= series.periods[-1] for row in r.rows):
                raise ValueError("Target must follow the training cutoff")
            r.config["environment"] = "isolated candidate"
        state, run_id = store_run(conn, r)
        results.append(
            dict(
                run=run_id,
                state=state,
                model=r.model_id,
                version=r.model_version,
                kind=r.kind,
                status=r.status,
                origins=r.n_origins,
                suite=r.suite,
                horizon=r.horizon,
                metrics=r.metrics,
                rankable=r.rankable,
                experiment=r.experiment_id,
                seconds=r.runtime_seconds,
            )
        )
    return dict(plan, status="review required", runs=results, notes=notes)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("indicator", choices=["gdp", "cpi", "wpi", "iip"])
    p.add_argument("--approve", choices=["initial", "revision", "version"])
    p.add_argument("--train", metavar="REVIEWED_FINGERPRINT")
    args = p.parse_args()
    url = os.environ["ARTHA_RESTORE_URL"]
    local_config(url, "55439", "artha_rehearsal")
    with psycopg.connect(url) as c:
        c.execute("set transaction isolation level repeatable read")
        result = evaluate(c, args.indicator, args.approve, args.train)
    print(json.dumps(result, default=str, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
