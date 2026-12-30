"""Read-only forecasting endpoints. They serve STORED experiment results only.

Nothing here trains a model or calls an external service; experiments are produced offline by
`python -m pipeline.forecasting.cli` and stored in forecast_runs / forecasts / scores.
"""

from __future__ import annotations

import re
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import date, datetime
from typing import Annotated, Any, Literal

import psycopg
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from app.config import get_settings
from app.db import connect

router = APIRouter(prefix="/api/v1/forecasting", tags=["forecasting"])

Indicator = Literal["cpi", "wpi", "iip", "gdp"]
# Must match pipeline/forecasting/experiments.py (a test enforces this). Index LEVELS, and real GDP LEVELS.
INDICATOR_SERIES: dict[str, str] = {
    "cpi": "mospi.cpi.2024.current.all_india.combined.general.index",
    "wpi": "mospi.wpi.2022-23.india.all_commodities.index",
    "iip": "mospi.iip.2022-23.india.general.index",
    "gdp": "mospi.nas.2022-23.india.gdp.real.level",
}
SERIES_TO_INDICATOR = {v: k for k, v in INDICATOR_SERIES.items()}
FREQUENCY: dict[str, Literal["monthly", "quarterly"]] = {
    "cpi": "monthly",
    "wpi": "monthly",
    "iip": "monthly",
    "gdp": "quarterly",
}
# Standard horizons (periods ahead) and the default initial training window of the V4 suites, per frequency.
HORIZONS_BY_FREQ: dict[str, tuple[int, ...]] = {"monthly": (1, 3, 6, 12), "quarterly": (1, 2, 4)}
INITIAL_TRAIN_BY_FREQ: dict[str, int] = {"monthly": 18, "quarterly": 8}


class LinkedSpec(BaseModel):
    """One documented official training history. `old_until_join`: the first component is used only for periods
    before the first period of the current series (it overlaps the current series and is never mixed in after)."""

    components: tuple[str, ...]
    old_until_join: bool
    kind: Literal["official_linked", "official_linking_factor"]
    factor: float | None = None
    note: str


# Official linked training histories (must match pipeline/forecasting/experiments.py LINKED_LOADERS). Runs are stored
# against the current series; the composite is recorded in each run's configuration (`training_data`).
LINKED_HISTORY: dict[str, LinkedSpec] = {
    "cpi": LinkedSpec(
        components=("mospi.cpi.2024.back.all_india.combined.general.index", INDICATOR_SERIES["cpi"]),
        old_until_join=False,
        kind="official_linked",
        note="MoSPI publishes the Back series on the same 2024 = 100 base, calculated with a documented linking factor, so it extends the Current series without overlap. Before 2025 it follows the 2012 basket's price movements.",
    ),
    "wpi": LinkedSpec(
        components=("mospi.wpi.2011-12.india.all_commodities.index", INDICATOR_SERIES["wpi"]),
        old_until_join=True,
        kind="official_linking_factor",
        factor=1.53,
        note="Before April 2023 the 2011-12 series is carried onto the 2022-23 base by ArthaSense with the Office of the Economic Adviser's published linking factor (old index / 1.53, OEA FAQ Q20). Those months follow the old basket's price movements; the official observations are not changed.",
    ),
    "iip": LinkedSpec(
        components=("mospi.iip.2011-12.india.general.index", INDICATOR_SERIES["iip"]),
        old_until_join=True,
        kind="official_linking_factor",
        factor=1.3834,
        note="Before April 2023 the 2011-12 General index is carried onto the 2022-23 base by ArthaSense with the NSO's published linking factor (old index / 1.3834). The new series also covers water supply and waste management, which the old one did not, so the link is approximate; the official observations are not changed.",
    ),
}
HORIZONS = HORIZONS_BY_FREQ["monthly"]
MIN_ORIGINS_EVALUATE = 5
MIN_ORIGINS_RANK = 12
DEFAULT_INITIAL_TRAIN = 18
BASELINE_MODEL = "naive"
MAX_PAGE = 200

# The eight algorithms evaluated for every indicator (must match pipeline/forecasting/registry.py CORE_MODELS).
CORE_MODELS = ("naive", "snaive", "drift", "ets", "arima", "sarima", "rf", "xgboost")
# Must match pipeline/forecasting/registry.py (a test enforces this). min_train is for monthly data.
MODEL_CATALOGUE: dict[str, dict[str, Any]] = {
    "naive": {
        "name": "Naive",
        "family": "baseline",
        "min_train": 1,
        "explanation": "Assumes every future period will equal the latest observed value.",
    },
    "snaive": {
        "name": "Seasonal naive",
        "family": "baseline",
        "min_train": 12,
        "explanation": "Uses the value from the same month (or quarter) one year earlier.",
    },
    "drift": {
        "name": "Drift",
        "family": "baseline",
        "min_train": 4,
        "explanation": "Extends the straight line between the first and last observation.",
    },
    "ets": {
        "name": "ETS",
        "family": "statistical",
        "min_train": 12,
        "explanation": "Exponential smoothing: recent periods weigh more; trend and seasonal form chosen by AICc on the training data.",
    },
    "arima": {
        "name": "ARIMA",
        "family": "statistical",
        "min_train": 11,
        "explanation": "Models period-to-period changes from their own recent past; order chosen by AICc on the training data.",
    },
    "sarima": {
        "name": "SARIMA",
        "family": "statistical",
        "min_train": 36,
        "explanation": "ARIMA with a yearly seasonal part; orders chosen by AICc on the training data.",
    },
    "rf": {
        "name": "Random Forest",
        "family": "machine_learning",
        "min_train": 37,
        "explanation": "Averages many decision trees trained on lagged period-to-period changes and the time of year.",
    },
    "xgboost": {
        "name": "XGBoost",
        "family": "machine_learning",
        "min_train": 37,
        "explanation": "Gradient-boosted trees trained on lagged period-to-period changes and the time of year.",
    },
    "chronos2": {
        "name": "Chronos-2",
        "family": "foundation",
        "min_train": 12,
        "explanation": "A pretrained time-series foundation model (needs a large download; not enabled).",
    },
    "timesfm25": {
        "name": "TimesFM 2.5",
        "family": "foundation",
        "min_train": 12,
        "explanation": "A pretrained time-series foundation model (needs a large download; not enabled).",
    },
}
ModelId = Literal[
    "naive", "snaive", "drift", "ets", "arima", "sarima", "rf", "xgboost", "chronos2", "timesfm25"
]

DISCLAIMER = (
    "Forecasts are statistical estimates, not official statistics or guaranteed outcomes. "
    "Backtests are retrospective unless explicitly marked point-in-time."
)


@contextmanager
def _db() -> Iterator[psycopg.Connection]:
    url = get_settings().database_url
    if not url:
        raise HTTPException(status_code=503, detail="database is not configured")
    try:
        with connect(url, get_settings().api_connect_timeout_s) as conn:
            yield conn
    except (psycopg.errors.UndefinedColumn, psycopg.errors.UndefinedTable):
        raise HTTPException(
            status_code=503, detail="Forecasting service not migrated. Retry later."
        ) from None
    except psycopg.Error:
        raise HTTPException(status_code=503, detail="database unavailable") from None


def _num(v: Any) -> float | None:
    return None if v is None else float(v)


# ---- models -------------------------------------------------------------------------------------


class ModelInfo(BaseModel):
    id: str
    name: str
    family: str
    explanation: str
    min_train: int
    status: Literal["evaluated", "not_evaluated", "unavailable"]
    unavailable_reason: str | None = None
    completed_runs: int
    is_baseline: bool


@router.get("/models", response_model=list[ModelInfo])
def list_models() -> list[ModelInfo]:
    """Catalogue of models with their real status in the stored experiments."""
    with _db() as conn:
        done = dict(conn.execute(
            "SELECT model_name, count(*) FROM forecast_runs WHERE status='completed' AND kind='backtest' GROUP BY 1"
        ).fetchall())  # fmt: skip
        reasons = dict(conn.execute(
            "SELECT DISTINCT ON (model_name) model_name, error FROM forecast_runs"
            " WHERE status='skipped' AND error LIKE 'unavailable:%%' ORDER BY model_name, id DESC"
        ).fetchall())  # fmt: skip
    out = []
    for mid, m in MODEL_CATALOGUE.items():
        n = int(done.get(mid, 0))
        status = "evaluated" if n else ("unavailable" if mid in reasons else "not_evaluated")
        out.append(ModelInfo(id=mid, completed_runs=n, status=status, unavailable_reason=public_reason(reasons.get(mid)),
                             is_baseline=mid == BASELINE_MODEL, **m))  # fmt: skip
    return out


# ---- series -------------------------------------------------------------------------------------


class TrainingComponent(BaseModel):
    series_code: str
    first_period: date
    last_period: date
    n_observations: int
    base_year: str | None = None
    # The transformation ArthaSense applied to this component ("none" or the official linking factor used).
    transformation: str = "none"


class TrainingHistory(BaseModel):
    """The series models are trained on when it is longer than the indicator's current series."""

    kind: Literal["official_linked", "official_linking_factor"] = "official_linked"
    n_observations: int
    first_period: date
    last_period: date
    join_period: date
    components: list[TrainingComponent]
    note: str
    linking_factor: float | None = None


class SeriesInfo(BaseModel):
    indicator: str
    series_code: str
    base_year: str | None
    frequency: Literal["monthly", "quarterly"] = "monthly"
    unit: str | None = None
    horizons: list[int] = []
    n_observations: int
    first_period: date | None
    last_period: date | None
    latest_value: float | None
    evaluable_horizons: list[int]
    forecast_status: Literal["no_data", "insufficient_history", "ready_not_run", "has_experiments"]
    reason: str | None = None
    completed_backtests: int
    future_forecasts: int
    last_experiment_at: datetime | None
    training_history: TrainingHistory | None = None


def _evaluable(
    n: int, initial_train: int = DEFAULT_INITIAL_TRAIN, horizons: tuple[int, ...] = HORIZONS
) -> list[int]:
    return [h for h in horizons if n - initial_train - h + 1 >= MIN_ORIGINS_EVALUATE]


def _months(a: date, b: date) -> int:
    return (b.year - a.year) * 12 + b.month - a.month


def _linked_history(conn: psycopg.Connection, indicator: str) -> TrainingHistory | None:
    """The official linked history, only when every component is stored, gap-free and the parts join exactly.

    For a linking-factor history the old series is counted only BEFORE the first month of the current series."""
    spec = LINKED_HISTORY.get(indicator)
    if not spec:
        return None
    parts: list[TrainingComponent] = []
    codes = spec.components
    cur_first = conn.execute(
        "SELECT min(o.period_date) FROM observations o JOIN series s ON s.id=o.series_id WHERE s.code=%s",
        (codes[-1],),
    ).fetchone()[0]
    if cur_first is None:
        return None
    for i, code in enumerate(codes):
        cut = cur_first if spec.old_until_join and i < len(codes) - 1 else None
        n, first, last, base = conn.execute(
            "SELECT count(DISTINCT o.period_date), min(o.period_date), max(o.period_date), max(s.base_year)"
            " FROM observations o JOIN series s ON s.id=o.series_id WHERE s.code=%s"
            " AND (%s::date IS NULL OR o.period_date < %s::date)",
            (code, cut, cut),
        ).fetchone()
        if not n or _months(first, last) + 1 != n:
            return None  # missing component or a gap: no linked history is claimed
        tr = f"divided by the official linking factor {spec.factor}" if cut and spec.factor else "none"
        parts.append(TrainingComponent(series_code=code, first_period=first, last_period=last, n_observations=n,
                                       base_year=base, transformation=tr))  # fmt: skip
    if any(_months(a.last_period, b.first_period) != 1 for a, b in zip(parts, parts[1:], strict=False)):
        return None  # overlap or hole at a join
    return TrainingHistory(kind=spec.kind, n_observations=sum(p.n_observations for p in parts),
                           first_period=parts[0].first_period, last_period=parts[-1].last_period,
                           join_period=parts[-1].first_period, components=parts, note=spec.note,
                           linking_factor=spec.factor)  # fmt: skip


@router.get("/series", response_model=list[SeriesInfo])
def list_series() -> list[SeriesInfo]:
    out = []
    with _db() as conn:
        for ind, code in INDICATOR_SERIES.items():
            freq = FREQUENCY[ind]
            horizons = HORIZONS_BY_FREQ[freq]
            meta = conn.execute("SELECT id, base_year, unit FROM series WHERE code=%s", (code,)).fetchone()
            n, first, last = 0, None, None
            latest = None
            if meta:
                n, first, last = conn.execute(
                    "SELECT count(DISTINCT period_date), min(period_date), max(period_date) FROM observations WHERE series_id=%s",
                    (meta[0],),
                ).fetchone()
                latest_row = conn.execute(
                    "SELECT o.value FROM observations o JOIN releases r ON r.id=o.release_id"
                    " WHERE o.series_id=%s ORDER BY o.period_date DESC, r.retrieved_at DESC, r.id DESC LIMIT 1",
                    (meta[0],),
                ).fetchone()
                latest = _num(latest_row[0]) if latest_row else None
            bt, fc, last_at = conn.execute(
                "SELECT count(*) FILTER (WHERE fr.kind='backtest' AND fr.status='completed'),"
                " count(*) FILTER (WHERE fr.kind='forecast' AND fr.status='completed'), max(fr.created_at)"
                " FROM forecast_runs fr JOIN series s ON s.id=fr.series_id WHERE s.code=%s",
                (code,),
            ).fetchone()
            linked = _linked_history(conn, ind)
            ev = _evaluable(linked.n_observations if linked else n, INITIAL_TRAIN_BY_FREQ[freq], horizons)
            unit = "monthly" if freq == "monthly" else "quarterly"
            if n == 0:
                status, reason = "no_data", "No observations stored."
            elif not ev:
                status = "insufficient_history"
                reason = (f"{n} {unit} observations: not enough to evaluate any horizon "
                          f"(needs {INITIAL_TRAIN_BY_FREQ[freq]} training periods plus at least {MIN_ORIGINS_EVALUATE} backtest origins).")  # fmt: skip
            elif bt or fc:
                status, reason = "has_experiments", None
            elif linked:
                status = "ready_not_run"
                reason = (f"The official linked history ({linked.n_observations} months) is long enough to test models, "
                          "but no tested forecast is stored yet.")  # fmt: skip
            else:
                status, reason = "ready_not_run", "Data is sufficient but no experiment has been run yet."
            out.append(SeriesInfo(indicator=ind, series_code=code, base_year=meta[1] if meta else None,
                                  frequency=freq, unit=meta[2] if meta else None, horizons=list(horizons),
                                  n_observations=n, first_period=first, last_period=last, latest_value=latest,
                                  evaluable_horizons=ev, forecast_status=status, reason=reason,
                                  completed_backtests=bt, future_forecasts=fc, last_experiment_at=last_at,
                                  training_history=linked))  # fmt: skip
    return out


# ---- runs ---------------------------------------------------------------------------------------


class Run(BaseModel):
    evaluation_runs: dict[int, int] = {}
    id: int
    experiment_id: str | None
    indicator: str | None
    model: str
    model_name: str
    kind: str
    status: str
    error: str | None
    horizon: int
    suite: str | None
    n_origins: int | None
    training_start: date | None
    training_cutoff: date
    dataset_fingerprint: str | None
    origins_fingerprint: str | None
    snapshot_policy: str | None
    random_seed: int | None
    runtime_seconds: float | None
    created_at: datetime
    evaluation_start: date | None = None
    evaluation_end: date | None = None
    metrics: dict[str, float] = {}
    # The exact configuration that produced this run, from its own stored configuration (never from the catalogue):
    # e.g. "SARIMA(1,1,0)(0,1,1)12", "ETS(A,Ad,N)", "Random Forest (recursive)". For a backtest whose order was
    # selected per origin it is the configuration chosen at the LAST origin.
    model_label: str | None = None
    model_parameters: dict[str, Any] = {}
    frequency: Literal["monthly", "quarterly"] = "monthly"
    training_history: Literal["current", "linked"] = "current"


_RUN_COLS = (
    "fr.id, fr.experiment_id, s.code, fr.model_name, fr.kind, fr.status, fr.error, fr.horizon, fr.suite, fr.n_origins,"
    " fr.training_start, fr.training_cutoff, fr.dataset_fingerprint, fr.origins_fingerprint, fr.snapshot_policy,"
    " fr.random_seed, fr.runtime_seconds, fr.created_at, fr.model_version,"
    " fr.configuration->'diagnostics', fr.configuration->'model', fr.configuration ? 'training_data'"
)
_CONFIG_KEYS = ("order", "seasonal_order", "trend", "damped", "seasonal", "seasonal_periods", "strategy", "lags",
                "selection", "m")  # fmt: skip


def _legacy_label(model: str, mcfg: dict[str, Any]) -> str | None:
    """Label of a V1-V3 run, built from its stored fixed configuration."""
    if model in ("arima", "sarima") and "order" in mcfg:
        p, d, q = mcfg["order"]
        so = mcfg.get("seasonal_order") or [0, 0, 0, 0]
        if model == "sarima" and len(so) == 4 and so[3]:
            return f"SARIMA({p},{d},{q})({so[0]},{so[1]},{so[2]}){so[3]}"
        return f"ARIMA({p},{d},{q})"
    if model == "ets" and "select" not in mcfg:
        return "ETS(A,Ad,N)" if mcfg.get("damped", True) else "ETS(A,A,N)"
    if model == "xgboost" and "strategy" not in mcfg:
        return "XGBoost (recursive, V1 features)"
    return None


def _label_and_config(model: str, diag: Any, mcfg: Any) -> tuple[str | None, dict[str, Any]]:
    diag = diag if isinstance(diag, dict) else {}
    mcfg = mcfg if isinstance(mcfg, dict) else {}
    label = diag.get("label") or diag.get("last_origin_label") or _legacy_label(model, mcfg)
    if label is None and model in ("naive", "snaive", "drift"):
        label = MODEL_CATALOGUE[model]["name"] + (
            f" (m={mcfg['m']})" if model == "snaive" and "m" in mcfg else ""
        )
    cfg = {k: diag[k] for k in _CONFIG_KEYS if diag.get(k) is not None}
    for k in ("order", "seasonal_order", "strategy", "m", "select"):
        if k in mcfg and k not in cfg:
            cfg[k] = mcfg[k]
    if diag.get("selected_labels"):
        cfg["selected_per_origin"] = diag["selected_labels"]
    if diag.get("interval_calibration"):
        cfg["interval_calibration"] = diag["interval_calibration"]

    def safe_label(value):
        return isinstance(value, str) and re.fullmatch(
            r"(?:S?ARIMA|ETS|XGBoost|Random Forest|Random forest|Naive|Seasonal naive|Drift)[ A-Za-z0-9(),.+-]{0,75}",
            value,
        )

    public = {}
    for key, value in cfg.items():
        if isinstance(value, (int, float)) or (
            isinstance(value, list) and all(isinstance(n, int) for n in value)
        ):
            public[key] = value
        elif key == "selected_per_origin" and isinstance(value, list):
            public[key] = [v for v in value if safe_label(v)]
        elif value in (
            "recursive",
            "direct",
            "add",
            "mul",
            "c",
            "n",
            "t",
            "aicc",
            "split_conformal_backtest_errors",
        ):
            public[key] = value
    return label if safe_label(label) else None, public


def public_reason(error: str | None) -> str | None:
    if not error:
        return None
    if error.startswith("unavailable:"):
        return "unavailable: model not installed or disabled"
    match = re.search(r"needs >= (\d{1,5}) training observations", error)
    if match:
        return f"Model needs >= {match[1]} training observations"
    if any(k in error for k in _INSUFFICIENT):
        return "Insufficient history: too few usable forecast origins"
    return "Model evaluation incomplete."


def public_configuration(cfg: dict) -> dict:
    """Training diagnostics can contain provider messages. Return only known research metadata."""
    fields = ("initial_train", "step", "window", "levels", "validation_initial_train")
    out = {k: cfg[k] for k in fields if isinstance(cfg.get(k), int)}
    policy = cfg.get("evaluation_policy")
    out["evaluation_policy"] = (
        policy
        if policy in ("point_in_time", "retrospective_latest", "retrospective_first")
        else "legacy_unverified"
    )
    for field, keys in (
        ("origin_counts", ("candidate", "attempted", "successful", "failed", "skipped", "eligible")),
        ("model", (*_CONFIG_KEYS, "n_estimators", "max_depth", "learning_rate", "min_rows")),
    ):
        values = cfg.get(field)
        if isinstance(values, dict):
            out[field] = {k: v for k, v in values.items() if k in keys and isinstance(v, (float, int))}
    return out


def _run(row: tuple[Any, ...], metrics: dict[str, float] | None = None, window: tuple | None = None) -> Run:
    (
        rid,
        eid,
        code,
        model,
        kind,
        status,
        error,
        horizon,
        suite,
        n_or,
        tstart,
        tcut,
        dfp,
        ofp,
        pol,
        seed,
        rt,
        created,
        _ver,
        diag,
        mcfg,
        linked,
    ) = row
    label, cfg = _label_and_config(model, diag, mcfg)
    ind = SERIES_TO_INDICATOR.get(code)
    return Run(model_label=label, model_parameters=cfg, frequency=FREQUENCY.get(ind or "", "monthly"),
               training_history="linked" if linked else "current",id=rid, experiment_id=eid, indicator=SERIES_TO_INDICATOR.get(code), model=model,
               model_name=MODEL_CATALOGUE.get(model, {}).get("name", model), kind=kind, status=status, error=public_reason(error),
               horizon=horizon, suite=suite, n_origins=n_or, training_start=tstart, training_cutoff=tcut,
               dataset_fingerprint=dfp, origins_fingerprint=ofp, snapshot_policy=pol, random_seed=seed,
               runtime_seconds=rt, created_at=created, metrics=metrics or {},
               evaluation_start=window[0] if window else None, evaluation_end=window[1] if window else None)  # fmt: skip


def _metrics_for(conn: psycopg.Connection, ids: list[int]) -> dict[int, dict[str, float]]:
    if not ids:
        return {}
    out: dict[int, dict[str, float]] = {i: {} for i in ids}
    for rid, metric, value in conn.execute(
        "SELECT run_id, metric, metric_value FROM scores WHERE run_id = ANY(%s)", (ids,)
    ):
        out[rid][metric] = float(value)
    return out


def _windows(conn: psycopg.Connection, ids: list[int]) -> dict[int, tuple[date, date]]:
    if not ids:
        return {}
    return {
        rid: (a, b)
        for rid, a, b in conn.execute(
            "SELECT run_id, min(target_date), max(target_date) FROM forecasts WHERE run_id = ANY(%s) GROUP BY run_id",
            (ids,),
        )
    }


class RunPage(BaseModel):
    total: int
    limit: int
    offset: int
    items: list[Run]


@router.get("/runs", response_model=RunPage)
def list_runs(
    indicator: Indicator | None = None,
    model: ModelId | None = None,
    horizon: Annotated[int | None, Query(ge=1, le=24)] = None,
    kind: Literal["backtest", "forecast"] | None = None,
    status: Literal["completed", "failed", "skipped"] | None = None,
    suite: Annotated[str | None, Query(max_length=40)] = None,
    limit: Annotated[int, Query(ge=1, le=MAX_PAGE)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> RunPage:
    where, params = ["1=1"], {}
    for col, val, key in (("s.code", INDICATOR_SERIES.get(indicator) if indicator else None, "code"),
                          ("fr.model_name", model, "model"), ("fr.horizon", horizon, "h"), ("fr.kind", kind, "kind"),
                          ("fr.status", status, "status"), ("fr.suite", suite, "suite")):  # fmt: skip
        if val is not None:
            where.append(f"{col} = %({key})s")
            params[key] = val
    clause = " AND ".join(where)
    with _db() as conn:
        total = conn.execute(
            f"SELECT count(*) FROM forecast_runs fr JOIN series s ON s.id=fr.series_id WHERE {clause}", params
        ).fetchone()[0]
        rows = conn.execute(
            f"SELECT {_RUN_COLS} FROM forecast_runs fr JOIN series s ON s.id=fr.series_id WHERE {clause}"
            " ORDER BY fr.created_at DESC, fr.id DESC LIMIT %(limit)s OFFSET %(offset)s",
            {**params, "limit": limit, "offset": offset},
        ).fetchall()
        ids = [r[0] for r in rows]
        mets, wins = _metrics_for(conn, ids), _windows(conn, ids)
    return RunPage(total=total, limit=limit, offset=offset,
                   items=[_run(r, mets.get(r[0]), wins.get(r[0])) for r in rows])  # fmt: skip


class RunDetail(Run):
    configuration: dict[str, Any]
    n_forecast_rows: int
    score_notes: dict[str, str | None] = {}
    score_samples: dict[str, int | None] = {}
    rankable: bool = False
    disclaimer: str = DISCLAIMER


@router.get("/runs/{run_id}", response_model=RunDetail)
def get_run(run_id: int) -> RunDetail:
    with _db() as conn:
        row = conn.execute(
            f"SELECT {_RUN_COLS}, fr.configuration FROM forecast_runs fr JOIN series s ON s.id=fr.series_id WHERE fr.id=%s",
            (run_id,),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="run not found")
        mets, wins = _metrics_for(conn, [run_id]), _windows(conn, [run_id])
        n_rows = conn.execute("SELECT count(*) FROM forecasts WHERE run_id=%s", (run_id,)).fetchone()[0]
        sc = conn.execute("SELECT metric, note, n_samples FROM scores WHERE run_id=%s", (run_id,)).fetchall()
    base = _run(row[:-1], mets.get(run_id), wins.get(run_id))
    return RunDetail(**base.model_dump(), configuration=public_configuration(row[-1]), n_forecast_rows=n_rows,
                     score_notes={m: "Partial sample" if n else None for m, n, _ in sc}, score_samples={m: s for m, _, s in sc},
                     rankable=bool(base.n_origins and base.n_origins >= MIN_ORIGINS_RANK))  # fmt: skip


# ---- forecasts / scores -------------------------------------------------------------------------


class ForecastRow(BaseModel):
    origin_date: date | None
    target_date: date
    step: int | None
    forecast: float
    actual: float | None
    lower_80: float | None
    upper_80: float | None
    lower_95: float | None
    upper_95: float | None
    interval_method: str | None


class ForecastPage(BaseModel):
    run_id: int
    kind: str
    indicator: str | None
    model: str
    horizon: int
    total: int
    limit: int
    offset: int
    note: str
    items: list[ForecastRow]


@router.get("/forecasts", response_model=ForecastPage)
def get_forecasts(
    run_id: Annotated[int, Query(ge=1)],
    limit: Annotated[int, Query(ge=1, le=MAX_PAGE)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> ForecastPage:
    with _db() as conn:
        run = conn.execute(
            f"SELECT {_RUN_COLS} FROM forecast_runs fr JOIN series s ON s.id=fr.series_id WHERE fr.id=%s",
            (run_id,),
        ).fetchone()
        if run is None:
            raise HTTPException(status_code=404, detail="run not found")
        total = conn.execute("SELECT count(*) FROM forecasts WHERE run_id=%s", (run_id,)).fetchone()[0]
        rows = conn.execute(
            "SELECT origin_date, target_date, step, point_forecast, actual_value, lower_80, upper_80, lower_95, upper_95,"
            " interval_method FROM forecasts WHERE run_id=%s ORDER BY target_date LIMIT %s OFFSET %s",
            (run_id, limit, offset),
        ).fetchall()
    r = _run(run)
    note = ("Genuine future forecast from the latest stored observation." if r.kind == "forecast"
            else "Historical backtest: each row is a prediction made at its origin and compared with the later actual value.")  # fmt: skip
    items = [ForecastRow(origin_date=o, target_date=t, step=s, forecast=float(p), actual=_num(a), lower_80=_num(l8),
                         upper_80=_num(u8), lower_95=_num(l95), upper_95=_num(u95), interval_method=m)
             for o, t, s, p, a, l8, u8, l95, u95, m in rows]  # fmt: skip
    return ForecastPage(run_id=run_id, kind=r.kind, indicator=r.indicator, model=r.model, horizon=r.horizon,
                        total=total, limit=limit, offset=offset, note=note, items=items)  # fmt: skip


class LatestForecast(BaseModel):
    run: Run | None
    items: list[ForecastRow]
    note: str


def compatible_runs(conn: psycopg.Connection, forecast_id: int) -> dict[int, int]:
    """Resolve only explicit experiment references, independently checking both persisted runs."""
    matches = conn.execute(
        """SELECT b.horizon, b.id
           FROM forecast_runs f
           JOIN forecast_runs b ON b.series_id=f.series_id AND b.model_name=f.model_name
             AND b.model_version=f.model_version AND b.random_seed=f.random_seed
             AND b.snapshot_policy=f.snapshot_policy AND b.dataset_fingerprint=f.dataset_fingerprint
             AND b.training_start=f.training_start AND b.training_cutoff < f.training_cutoff
             AND b.experiment_id=f.configuration->'evaluation_ids'->>(b.horizon::text)
           JOIN scores s ON s.run_id=b.id AND s.metric='mae'
           WHERE f.id=%s AND f.kind='forecast' AND f.status='completed'
             AND b.kind='backtest' AND b.status='completed' AND b.horizon BETWEEN 1 AND f.horizon
             AND b.n_origins >= %s AND b.n_origins=s.n_samples AND s.metric_value>=0
             AND b.origins_fingerprint <> '' AND b.dataset_fingerprint <> ''
             AND b.configuration->'libraries'=f.configuration->'libraries'
             AND b.configuration->'input_releases' IS NOT DISTINCT FROM f.configuration->'input_releases'
             AND b.configuration->>'evaluation_policy'='retrospective_' || f.snapshot_policy
             AND b.configuration->>'actual_policy'=f.snapshot_policy
             AND COALESCE(b.configuration->>'frequency','M')=CASE WHEN f.series_id IN
                (SELECT id FROM series WHERE frequency='quarterly') THEN 'Q' ELSE 'M' END
             AND b.configuration->'model'=f.configuration->'model'
             AND b.configuration->'config_set'=f.configuration->'config_set'
             AND b.configuration->'pipeline_version'=f.configuration->'pipeline_version'
             AND b.configuration->'evaluation_policy'=f.configuration->'evaluation_policy'
             AND b.configuration->'actual_policy'=f.configuration->'actual_policy'
             AND b.configuration->'training_data' IS NOT DISTINCT FROM f.configuration->'training_data'
             AND b.configuration->'frequency' IS NOT DISTINCT FROM f.configuration->'frequency'
             AND b.configuration->'initial_train'=f.configuration->'validation_initial_train'
             AND b.configuration->>'step'='1' AND b.configuration->'window'='null'::jsonb
             AND b.configuration->'origin_counts'->>'eligible'=b.n_origins::text
             AND b.configuration->'origin_counts'->>'failed'='0'
             AND b.n_origins=(SELECT count(*) FROM forecasts p WHERE p.run_id=b.id
                  AND p.actual_value IS NOT NULL AND p.point_forecast IS NOT NULL
                  AND p.origin_date<p.target_date AND p.target_date<=f.training_cutoff AND p.step=b.horizon)
        """,
        (forecast_id, MIN_ORIGINS_EVALUATE),
    )
    return dict(matches.fetchall())


@router.get("/forecasts/latest", response_model=LatestForecast)
def latest_forecast(
    indicator: Indicator, model: ModelId, horizon: Annotated[int, Query(ge=1, le=24)]
) -> LatestForecast:
    """Newest stored genuine-future forecast for an indicator/model with at least `horizon` steps."""
    with _db() as conn:
        return _latest(conn, indicator, model, horizon)


@router.get("/forecasts/batch", response_model=list[LatestForecast])
def latest_batch(
    indicator: Indicator,
    model: Annotated[list[ModelId], Query(min_length=1, max_length=16)],
    horizon: Annotated[list[int], Query(min_length=1, max_length=16)],
):
    """Resolve an explorer's selected model and horizon pairs in a single database snapshot."""
    if len(model) != len(horizon) or any(not 1 <= h <= 24 for h in horizon):
        raise HTTPException(status_code=422, detail="Expected matching model and horizon pairs")
    pairs = list(zip(model, horizon, strict=True))
    if len(set(pairs)) != len(pairs):
        raise HTTPException(status_code=422, detail="Duplicate forecast selection")
    with _db() as conn:
        conn.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
        return [_latest(conn, indicator, m, h) for m, h in pairs]


def _latest(conn, indicator, model, horizon):
    row = conn.execute(
        f"SELECT {_RUN_COLS} FROM forecast_runs fr JOIN series s ON s.id=fr.series_id"
        " WHERE s.code=%s AND fr.model_name=%s AND fr.kind='forecast' AND fr.status='completed' AND fr.horizon >= %s"
        " ORDER BY fr.created_at DESC, fr.id DESC LIMIT 1",
        (INDICATOR_SERIES[indicator], model, horizon),
    ).fetchone()
    if row is None:
        return LatestForecast(
            run=None, items=[], note="No forecast has been stored for this model and horizon."
        )
    rows = conn.execute(
        "SELECT origin_date, target_date, step, point_forecast, actual_value, lower_80, upper_80, lower_95, upper_95,"
        " interval_method FROM forecasts WHERE run_id=%s AND step <= %s ORDER BY target_date",
        (row[0], horizon),
    ).fetchall()
    run = _run(row)
    run.evaluation_runs = compatible_runs(conn, run.id)
    items = [ForecastRow(origin_date=o, target_date=t, step=s, forecast=float(p), actual=None, lower_80=_num(l8),
                         upper_80=_num(u8), lower_95=_num(l95), upper_95=_num(u95), interval_method=m)
             for o, t, s, p, _a, l8, u8, l95, u95, m in rows]  # fmt: skip
    return LatestForecast(run=run, items=items, note="Genuine future forecast. " + DISCLAIMER)


class ScoreRow(BaseModel):
    run_id: int
    model: str
    horizon: int
    metric: str
    value: float
    n_samples: int | None
    evaluation_start: date | None
    evaluation_end: date | None
    note: str | None


@router.get("/scores", response_model=list[ScoreRow])
def get_scores(
    indicator: Indicator | None = None,
    model: ModelId | None = None,
    horizon: Annotated[int | None, Query(ge=1, le=24)] = None,
    metric: Annotated[str | None, Query(max_length=30, pattern="^[a-z0-9_]+$")] = None,
    limit: Annotated[int, Query(ge=1, le=MAX_PAGE)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[ScoreRow]:
    where, params = ["fr.kind='backtest'", "fr.status='completed'"], {}
    for col, val, key in (("s.code", INDICATOR_SERIES.get(indicator) if indicator else None, "code"),
                          ("fr.model_name", model, "model"), ("fr.horizon", horizon, "h"), ("sc.metric", metric, "metric")):  # fmt: skip
        if val is not None:
            where.append(f"{col} = %({key})s")
            params[key] = val
    with _db() as conn:
        rows = conn.execute(
            "SELECT sc.run_id, fr.model_name, fr.horizon, sc.metric, sc.metric_value, sc.n_samples, sc.evaluation_start,"
            " sc.evaluation_end, sc.note FROM scores sc JOIN forecast_runs fr ON fr.id=sc.run_id"
            f" JOIN series s ON s.id=fr.series_id WHERE {' AND '.join(where)}"
            " ORDER BY fr.horizon, fr.model_name, sc.metric LIMIT %(limit)s OFFSET %(offset)s",
            {**params, "limit": limit, "offset": offset},
        ).fetchall()
    return [ScoreRow(run_id=a, model=b, horizon=c, metric=d, value=float(e), n_samples=f, evaluation_start=g,
                     evaluation_end=h, note="Partial sample" if i else None) for a, b, c, d, e, f, g, h, i in rows]  # fmt: skip


# ---- per-indicator model status ----------------------------------------------------------------------------


class ModelStatus(BaseModel):
    model: str
    model_name: str
    family: str
    is_baseline: bool
    status: Literal["available", "insufficient_history", "training_failed", "not_trained", "unsupported"]
    reason: str | None = None
    forecast_horizons: list[
        int
    ] = []  # horizons of the newest stored future forecast (and every shorter view)
    latest_forecast_run: int | None = None
    model_label: str | None = None
    completed_backtests: int = 0


class ModelStatusPage(BaseModel):
    indicator: str
    frequency: Literal["monthly", "quarterly"]
    models: list[ModelStatus]
    note: str


_INSUFFICIENT = (
    "needs >=",
    "usable forecast origin",
    "initial training window",
    "not enough",
    "insufficient",
)


@router.get("/model-status", response_model=ModelStatusPage)
def model_status(indicator: Indicator) -> ModelStatusPage:
    """Status of each of the eight algorithms for one indicator, derived from the stored runs only:
    available (a future forecast is stored), insufficient_history, training_failed, not_trained
    (nothing stored, or backtested without a stored future forecast), unsupported (the model cannot run here)."""
    code = INDICATOR_SERIES[indicator]
    with _db() as conn:
        rows = conn.execute(
            f"SELECT {_RUN_COLS} FROM forecast_runs fr JOIN series s ON s.id=fr.series_id"
            " WHERE s.code=%s AND fr.model_name = ANY(%s) ORDER BY fr.created_at DESC, fr.id DESC",
            (code, list(CORE_MODELS)),
        ).fetchall()
    out = []
    for mid in CORE_MODELS:
        mine = [_run(r) for r in rows if r[3] == mid]
        fc = next((r for r in mine if r.kind == "forecast" and r.status == "completed"), None)
        n_bt = sum(1 for r in mine if r.kind == "backtest" and r.status == "completed")
        cat = MODEL_CATALOGUE[mid]
        base = {"model": mid, "model_name": cat["name"], "family": cat["family"], "is_baseline": mid == BASELINE_MODEL,
                "completed_backtests": n_bt}  # fmt: skip
        if fc:
            out.append(ModelStatus(**base, status="available", forecast_horizons=list(range(1, fc.horizon + 1)),
                                   latest_forecast_run=fc.id, model_label=fc.model_label))  # fmt: skip
            continue
        bad = next((r for r in mine if r.status != "completed"), None)
        if bad and bad.status == "failed":
            out.append(ModelStatus(**base, status="training_failed", reason=bad.error))
        elif bad and (bad.error or "").startswith("unavailable"):
            out.append(ModelStatus(**base, status="unsupported", reason=bad.error))
        elif bad and any(k in (bad.error or "") for k in _INSUFFICIENT):
            out.append(ModelStatus(**base, status="insufficient_history", reason=bad.error))
        elif n_bt:
            out.append(
                ModelStatus(
                    **base,
                    status="not_trained",
                    reason="Backtested, but no validated future forecast is stored.",
                )
            )
        else:
            out.append(
                ModelStatus(
                    **base, status="not_trained", reason="No run of this model is stored for this indicator."
                )
            )
    return ModelStatusPage(indicator=indicator, frequency=FREQUENCY[indicator], models=out,
                           note="Availability means a stored forecast exists. Evaluation evidence is checked separately.")  # fmt: skip


# ---- comparison ---------------------------------------------------------------------------------

LOWER_IS_BETTER = ("mae", "rmse", "mase", "smape")


class ComparedModel(BaseModel):
    run_id: int
    model: str
    model_name: str
    is_baseline: bool
    n_origins: int
    runtime_seconds: float | None
    metrics: dict[str, float]
    vs_baseline_mae_pct: float | None = None


class ExcludedModel(BaseModel):
    model: str
    model_name: str
    reason: str


class ComparisonGroup(BaseModel):
    group_id: str
    indicator: str
    horizon: int
    dataset_fingerprint: str | None
    origins_fingerprint: str | None
    evaluation_start: date | None
    evaluation_end: date | None
    n_origins: int
    comparable: bool
    rankable: bool
    best: dict[str, str]
    warnings: list[str]
    models: list[ComparedModel]


class Comparison(BaseModel):
    indicator: str
    horizon: int
    baseline: str
    groups: list[ComparisonGroup]
    excluded: list[ExcludedModel]
    note: str


@router.get("/comparison", response_model=Comparison)
def comparison(indicator: Indicator, horizon: Annotated[int, Query(ge=1, le=24)]) -> Comparison:
    """Only runs on the SAME series, data snapshot, horizon AND forecast origins are put side by side."""
    code = INDICATOR_SERIES[indicator]
    with _db() as conn:
        rows = conn.execute(
            f"SELECT {_RUN_COLS} FROM forecast_runs fr JOIN series s ON s.id=fr.series_id"
            " WHERE s.code=%s AND fr.kind='backtest' AND fr.horizon=%s ORDER BY fr.created_at DESC, fr.id DESC",
            (code, horizon),
        ).fetchall()
        done = [
            r for r in rows if r[5] == "completed" and r[12] and r[13] and (r[9] or 0) >= MIN_ORIGINS_EVALUATE
        ]
        mets, wins = _metrics_for(conn, [r[0] for r in done]), _windows(conn, [r[0] for r in done])
    grouped: dict[tuple[str | None, str | None], list[tuple]] = {}
    for r in done:
        if "mae" in mets.get(r[0], {}):
            grouped.setdefault((r[12], r[13]), []).append(r)
    groups: list[ComparisonGroup] = []
    for (dfp, ofp), members in grouped.items():
        latest_by_model: dict[str, tuple] = {}
        for r in members:  # newest first: keep one run per model
            latest_by_model.setdefault(r[3], r)
        chosen = list(latest_by_model.values())
        base_mae = next((mets[r[0]].get("mae") for r in chosen if r[3] == BASELINE_MODEL), None)
        models, n_set = [], {r[9] for r in chosen}
        for r in sorted(chosen, key=lambda r: r[3]):
            m = mets.get(r[0], {})
            vs = (
                (m["mae"] / base_mae - 1) * 100
                if base_mae and "mae" in m and r[3] != BASELINE_MODEL
                else None
            )
            models.append(ComparedModel(run_id=r[0], model=r[3], model_name=MODEL_CATALOGUE.get(r[3], {}).get("name", r[3]),
                                        is_baseline=r[3] == BASELINE_MODEL, n_origins=r[9], runtime_seconds=r[16],
                                        metrics=m, vs_baseline_mae_pct=vs))  # fmt: skip
        n = max(n_set)
        comparable = len(models) >= 2
        rankable = comparable and len(n_set) == 1 and n >= MIN_ORIGINS_RANK
        warnings = []
        if len(models) < 2:
            warnings.append(
                "Only one model was evaluated on this exact data and origin set: nothing to compare."
            )
        if BASELINE_MODEL not in latest_by_model:
            warnings.append("The naive baseline was not evaluated on this origin set.")
        if n < MIN_ORIGINS_RANK:
            warnings.append(
                f"Only {n} backtest origins (< {MIN_ORIGINS_RANK}): differences are indicative, not evidence of superiority."
            )
        best: dict[str, str] = {}
        if rankable:
            for metric in LOWER_IS_BETTER:
                vals = [(m.metrics[metric], m.model) for m in models if metric in m.metrics]
                if len(vals) >= 2:
                    best[metric] = min(vals)[1]
            warnings.append("Differences between models are not tested for statistical significance.")
        w = [wins.get(r[0]) for r in chosen if wins.get(r[0])]
        groups.append(ComparisonGroup(
            group_id=f"{dfp}-{ofp}", indicator=indicator, horizon=horizon, dataset_fingerprint=dfp,
            origins_fingerprint=ofp, evaluation_start=min(a for a, _ in w) if w else None,
            evaluation_end=max(b for _, b in w) if w else None, n_origins=n, comparable=comparable,
            rankable=rankable, best=best, warnings=warnings, models=models))  # fmt: skip
    groups.sort(key=lambda g: (-len(g.models), -g.n_origins))
    excluded = []
    seen: set[str] = set()
    # Runs on a superseded data vintage (e.g. CPI's 2025 runs on the 12-month Current series, before the linked
    # history) are not reasons for excluding a model from today's comparison. When every run shares one dataset
    # fingerprint (WPI, IIP) this changes nothing.
    live_fps = {r[12] for r in done}
    for r in rows:
        if live_fps and r[12] not in live_fps:
            continue
        if r[5] != "completed" and r[3] not in seen:
            seen.add(r[3])
            excluded.append(ExcludedModel(model=r[3], model_name=MODEL_CATALOGUE.get(r[3], {}).get("name", r[3]),
                                          reason=public_reason(r[6]) or r[5]))  # fmt: skip
    return Comparison(
        indicator=indicator,
        horizon=horizon,
        baseline=BASELINE_MODEL,
        groups=groups[:10],
        excluded=excluded,
        note="Models are compared only when evaluated on identical data and forecast origins.",
    )
