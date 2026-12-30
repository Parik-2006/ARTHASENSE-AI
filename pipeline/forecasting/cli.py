"""Forecasting command line.

    python -m pipeline.forecasting.cli models
    python -m pipeline.forecasting.cli backtest --indicator wpi --models naive,snaive,ets --horizons 1,3,6
    python -m pipeline.forecasting.cli forecast --indicator iip --model ets --horizon 3
    python -m pipeline.forecasting.cli backtest ... --save        # also store in PostgreSQL
    python -m pipeline.forecasting.cli suite --name all --indicator cpi --history linked   # CPI on the official linked history
    python -m pipeline.forecasting.cli suite --name v4 --indicator all --history linked     # V4: eight models, linked
    python -m pipeline.forecasting.cli suite --name v4 --indicator gdp                      # V4: quarterly GDP

Reads the stored index series (read-only). Nothing is written unless --save is given, and --save
needs migration 0002. Results printed here are real backtest outputs, never samples.
"""

from __future__ import annotations

import argparse
import json
import sys
from collections.abc import Callable

import psycopg

from pipeline.forecasting import registry
from pipeline.forecasting.experiments import (
    CODE_VERSION,
    DEFAULT_HORIZONS,
    FUTURE_HORIZON,
    FUTURE_MODELS,
    HISTORIES,
    INDICATORS,
    LINKED_SUITES,
    SUITES,
    RunRecord,
    backtest_records,
    dataset_fingerprint,
    forecast_record,
    load_training,
    suite_applies,
    suite_initial_train,
    suite_records,
    v4_future_records,
)
from pipeline.forecasting.persistence import store_run
from pipeline.ingest.config import database_url
from pipeline.ingest.safety import RemoteTargetRefused, require_allowed_host
from pipeline.research.loader import LoaderError


def _ints(text: str) -> tuple[int, ...]:
    return tuple(int(x) for x in text.split(",") if x.strip())


def _fmt(v: float | None, digits: int = 3) -> str:
    return "  n/a" if v is None else f"{v:.{digits}f}"


def print_table(records: list[RunRecord]) -> None:
    print(
        f"{'model':8} {'h':>2} {'n':>3} {'MAE':>7} {'RMSE':>7} {'MASE':>6} {'sMAPE%':>7} {'cov80':>6} {'cov95':>6}  note"
    )
    for r in records:
        m = {k: v["value"] for k, v in r.metrics.items()}
        note = r.error or ("indicative only (<12 origins)" if not r.rankable else "")
        print(f"{r.model_id:8} {r.horizon:>2} {r.n_origins:>3} {_fmt(m.get('mae'))} {_fmt(m.get('rmse'))}"
              f" {_fmt(m.get('mase'), 2)} {_fmt(m.get('smape'), 2)} {_fmt(m.get('coverage_80'), 2)} {_fmt(m.get('coverage_95'), 2)}  {note}")  # fmt: skip


def _suite_names(name: str, linked: bool) -> list[str]:
    """'all' = the V1-V3 suites + V3 futures (unchanged behaviour); 'v4' = the V4 suites + V4 futures."""
    if name == "all":
        return [n for n in ([*LINKED_SUITES] if linked else [*SUITES]) if not n.startswith("v4")] + ["future"]
    if name == "v4":
        return [n for n in ([*LINKED_SUITES] if linked else [*SUITES]) if n.startswith("v4")] + ["future_v4"]
    return [name]


def cached_suite(conn, ts, seed, names):
    """Only reuse a complete successful V4 batch with identical inputs and implementation."""
    from pipeline.forecasting.experiments import suite_config

    futures = "future_v4" in names
    names = [name for name in names if name != "future_v4"]
    if not names or any(not name.startswith("v4_") for name in names):
        return False
    required = {
        (name, m, h)
        for name in names
        if suite_applies(ts, name)
        for m in suite_config(name)["models"]
        for h in suite_config(name)["horizons"]
    }
    if not required:
        return False
    rows = conn.execute(
        """SELECT suite,model_name,horizon,status,configuration,model_version
        FROM forecast_runs WHERE kind='backtest' AND dataset_fingerprint=%s AND random_seed=%s
        AND configuration->>'pipeline_version'=%s""",
        (dataset_fingerprint(ts), seed, CODE_VERSION),
    )
    libraries = registry.library_versions()
    for name, mid, h, status, cfg, version in rows:
        if (name, mid, h) not in required:
            continue
        expected = json.loads(json.dumps(registry.effective_config(mid, ts.freq, "v4")))
        if (
            status == "completed"
            and cfg.get("config_set") == "v4"
            and cfg.get("model") == expected
            and cfg.get("libraries") == libraries
            and version == registry.get_spec(mid).cls.version
            and cfg.get("initial_train") == suite_initial_train(ts, name)
            and cfg.get("window") is None
            and cfg.get("step") == 1
            and cfg.get("evaluation_policy") == "retrospective_latest"
        ):
            required.remove((name, mid, h))
    if required:
        return False
    if not futures:
        return True
    # Each model must also have a complete six-month issuance backed by this same cohort.
    from pipeline.forecasting.experiments import FUTURE_HORIZON_BY_FREQ

    target = FUTURE_HORIZON_BY_FREQ[ts.freq]
    rows = conn.execute(
        """SELECT f.model_name,f.model_version,f.configuration FROM forecast_runs f
       WHERE f.kind='forecast' AND f.status='completed' AND f.dataset_fingerprint=%s
       AND f.random_seed=%s AND f.horizon=%s AND f.configuration->>'pipeline_version'=%s
       AND (SELECT count(*) FROM forecasts WHERE run_id=f.id)=%s
       AND EXISTS(SELECT 1 FROM forecast_runs b WHERE b.experiment_id=f.configuration->'evaluation_ids'->>%s
         AND b.dataset_fingerprint=f.dataset_fingerprint AND b.model_name=f.model_name
         AND b.horizon=f.horizon AND b.kind='backtest' AND b.status='completed')""",
        (dataset_fingerprint(ts), seed, target, CODE_VERSION, target, str(target)),
    )
    found = {
        mid
        for mid, version, cfg in rows
        if mid in registry.CORE_MODELS
        and version == registry.get_spec(mid).cls.version
        and cfg.get("libraries") == libraries
        and cfg.get("model") == json.loads(json.dumps(registry.effective_config(mid, ts.freq, "v4")))
    }
    return found == set(registry.CORE_MODELS)


def run_suites(connect: Callable[[], psycopg.Connection], args: argparse.Namespace) -> int:
    """`connect` opens a SHORT-LIVED autocommit connection. Training can take tens of minutes, so no connection is
    held open across it: data are read on one connection, and each batch of runs is stored on a fresh one in which
    every run commits on its own (a hosted pooler drops long idle-in-transaction sessions, which would roll back a
    whole batch)."""
    linked = args.history == "linked"
    if (args.name in LINKED_SUITES) != linked and args.name not in ("all", "future", "future_v4", "v4"):
        print(
            f"Error: suite {args.name!r} is for {'a linked' if args.name in LINKED_SUITES else 'the current'} history",
            file=sys.stderr,
        )
        return 2
    names = _suite_names(args.name, linked)
    inds = sorted(INDICATORS) if args.indicator == "all" else [args.indicator]
    totals = {"stored": 0, "exists": 0, "records": 0, "skipped": 0}
    for ind in inds:
        try:
            with connect() as conn:
                ts = load_training(conn, ind, args.history)
        except (LoaderError, ValueError) as exc:
            print(f"{ind.upper()}: not available ({exc})")
            continue
        unit = "months" if ts.freq == "M" else "quarters"
        span = f"{ts.periods[0]:%Y-%m}..{ts.periods[-1]:%Y-%m}"
        print(
            f"\n== {ind.upper()}: {len(ts)} {unit} {span}, base {ts.base_year}"
            + (f", linked at {ts.join_period:%Y-%m} ({' + '.join(ts.components)})" if ts.join_period else "")
        )
        if args.save and linked and args.name in ("v4_linked", "v4"):
            with connect() as conn:
                if cached_suite(conn, ts, args.seed, names):
                    print("Reusing complete matching V4 evaluation suite.")
                    continue
        evaluations = []
        for name in names:
            if name == "future":
                if ts.freq != "M":
                    continue
                recs = []
                for mid in FUTURE_MODELS:
                    try:
                        recs.append(forecast_record(ts, ind, mid, FUTURE_HORIZON, seed=args.seed))
                    except ValueError as exc:
                        print(f"  future {mid}: refused ({exc})")
                print(f"-- future forecasts (h={FUTURE_HORIZON}): {len(recs)} run(s)")
            elif name == "future_v4":
                recs, notes = v4_future_records(
                    ts, ind, args.history, args.seed, evaluations=evaluations or None
                )
                print(
                    f"-- V4 future forecasts: {', '.join(f'{r.model_id} h={r.horizon}' for r in recs) or 'none'}"
                )
                for n in notes:
                    print(f"  {n}")
            else:
                if not suite_applies(ts, name):
                    continue
                recs = suite_records(ts, ind, name, args.seed)
                evaluations.extend(recs)
                print(f"-- suite {name} (initial train {suite_initial_train(ts, name)})")
                print_table([r for r in recs if r.status == "completed"])
                for r in recs:
                    if r.status != "completed":
                        totals["skipped"] += 1
                skipped = sorted({(r.model_id, r.status, r.error) for r in recs if r.status != "completed"})
                for mid, st, why in skipped[:12]:
                    print(f"  {st} {mid}: {why}")
            totals["records"] += len(recs)
            if args.save and recs:
                with connect() as conn:
                    for r in recs:
                        state, _ = store_run(conn, r)
                        totals[state] += 1
    print(
        f"\nrecords: {totals['records']}  stored: {totals['stored']}  "
        f"already stored: {totals['exists']}  skipped/failed runs: {totals['skipped']}"
    )
    if not args.save:
        print("(not saved: add --save to store in PostgreSQL)")
    return 0


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="python -m pipeline.forecasting.cli", description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)  # fmt: skip
    sub = p.add_subparsers(dest="cmd", required=True)
    joint = sub.add_parser("release-backtest", help="Historical CPI/WPI or GDP/IIP one-period regression")
    joint.add_argument("--indicator", choices=("gdp", "cpi"), required=True)
    sub.add_parser("models", help="list models, minimum history and availability")
    b = sub.add_parser("backtest", help="rolling-origin backtest")
    b.add_argument("--indicator", required=True, choices=sorted(INDICATORS))
    b.add_argument("--models", required=True, help="comma-separated ids (see `models`)")
    b.add_argument("--horizons", default=",".join(map(str, DEFAULT_HORIZONS)))
    b.add_argument("--initial-train", type=int, default=18)
    b.add_argument("--step", type=int, default=1)
    b.add_argument("--window", type=int, default=None, help="rolling window length (default: expanding)")
    b.add_argument("--seed", type=int, default=0)
    b.add_argument("--suite", default=None)
    b.add_argument(
        "--point-in-time", action="store_true", help="Require stored vintages at each UTC boundary"
    )
    b.add_argument("--json", action="store_true")
    b.add_argument("--history", default="current", choices=HISTORIES)
    b.add_argument("--save", action="store_true", help="store runs in PostgreSQL (idempotent)")
    su = sub.add_parser("suite", help="run a predefined research suite (reproducible)")
    su.add_argument(
        "--name", required=True, choices=[*SUITES, *LINKED_SUITES, "future", "future_v4", "all", "v4"]
    )
    su.add_argument("--indicator", default="all", choices=[*sorted(INDICATORS), "all"])
    su.add_argument(
        "--history",
        default="current",
        choices=HISTORIES,
        help="training history: current series (default) or the official linked history (CPI)",
    )
    su.add_argument("--seed", type=int, default=0)
    su.add_argument("--save", action="store_true", help="store runs in PostgreSQL (idempotent)")
    f = sub.add_parser("forecast", help="forecast the genuine future from the full stored series")
    f.add_argument("--indicator", required=True, choices=sorted(INDICATORS))
    f.add_argument("--model", required=True)
    f.add_argument("--horizon", required=True, type=int)
    f.add_argument("--initial-train", type=int, default=18)
    f.add_argument("--seed", type=int, default=0)
    f.add_argument("--json", action="store_true")
    f.add_argument("--history", default="current", choices=HISTORIES)
    f.add_argument("--save", action="store_true")
    for sp in (b, su, f):
        sp.add_argument(
            "--allow-host", default=None, help="with --save: DB hosts accepted (default: local only)"
        )
    args = p.parse_args(argv)

    if args.cmd == "models":
        print(f"{'id':10} {'family':17} {'min train':>9}  availability")
        for s in registry.SPECS.values():
            ok, why = registry.availability(s.id)
            print(
                f"{s.id:10} {s.family:17} {registry.min_train(s.id):>9}  {'available' if ok else 'UNAVAILABLE: ' + str(why)}"
            )
        return 0

    url = database_url()
    if not url:
        print("Error: ARTHASENSE_DATABASE_URL is not set (see .env.example)", file=sys.stderr)
        return 2
    if getattr(args, "save", False):
        try:  # same rule as ingestion: stored runs go to a local database unless a host is named explicitly
            require_allowed_host(url, args.allow_host)
        except RemoteTargetRefused as exc:
            print(f"Error: {exc}", file=sys.stderr)
            return 2
    try:
        if args.cmd == "suite":  # no connection is held open across training (see run_suites)
            return run_suites(lambda: psycopg.connect(url, connect_timeout=10, autocommit=True), args)
        with psycopg.connect(url, connect_timeout=5) as conn:
            if args.cmd == "release-backtest":
                from pipeline.forecasting.release_features import PAIRS, evaluate
                from pipeline.research.loader import load_vintages

                ts = load_training(conn, args.indicator, "current")
                result = evaluate(
                    load_vintages(conn, ts.series_code),
                    load_vintages(conn, INDICATORS[PAIRS[args.indicator]]),
                    dict(zip(ts.periods, ts.values, strict=True)),
                    ts.freq == "Q",
                )
                print(json.dumps(result, default=str))
                return 0
            ts = load_training(conn, args.indicator, args.history)
            n = len(ts)
            print(
                f"{args.indicator.upper()} index, base {ts.base_year}, {n} months {ts.periods[0]:%Y-%m} to {ts.periods[-1]:%Y-%m}"
            )
            if args.cmd == "backtest":
                from pipeline.research.loader import load_vintages

                vintages = load_vintages(conn, ts.series_code) if args.point_in_time else None
                print("Training:", "point-in-time" if args.point_in_time else "retrospective latest vintage")
                horizons = _ints(args.horizons)
                records: list[RunRecord] = []
                for mid in [m.strip() for m in args.models.split(",") if m.strip()]:
                    records += backtest_records(ts, args.indicator, mid, horizons, initial_train=args.initial_train,
                                                step=args.step, window=args.window, seed=args.seed, suite=args.suite,
                                                vintages=vintages)  # fmt: skip
            else:
                records = [forecast_record(ts, args.indicator, args.model, args.horizon,
                                           initial_train=args.initial_train, seed=args.seed)]  # fmt: skip
            if args.json:
                print(json.dumps([{**{k: getattr(r, k) for k in ("experiment_id", "kind", "model_id", "horizon", "status",
                                                                  "error", "n_origins", "metrics", "rankable")},
                                   "rows": r.rows} for r in records], default=str, indent=2))  # fmt: skip
            elif args.cmd == "backtest":
                print_table(records)
            else:
                for row in records[0].rows:
                    lo, hi = row.get("lower_80"), row.get("upper_80")
                    iv = f"  80%: [{lo:.2f}, {hi:.2f}]" if lo is not None else "  (no interval)"
                    print(f"  {row['target_date']:%Y-%m}  {row['point']:.2f}{iv}")
            if args.save:
                for r in records:
                    state, run_id = store_run(conn, r)
                    print(f"  saved {r.model_id} h={r.horizon}: {state} (run {run_id})")
            else:
                print("(not saved: add --save to store in PostgreSQL)")
    except (LoaderError, ValueError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
    except psycopg.Error as exc:
        print(f"Database error: {type(exc).__name__}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
