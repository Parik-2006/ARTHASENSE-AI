"""Release-aware experimental price and activity regressions. Never used as V4 evidence."""

from datetime import UTC, date, datetime
from statistics import mean

import numpy as np

from pipeline.forecasting.backtesting import MIN_ORIGINS_EVALUATE, MIN_ORIGINS_RANK
from pipeline.research.loader import Vintage, vintage_at

# Industrial activity as a proxy for quarterly output and wholesale price pressure for CPI.
PAIRS = {"gdp": "iip", "cpi": "wpi"}


def shift(period: date, n: int) -> date:
    year, m = divmod(period.year * 12 + period.month - 1 + n, 12)
    return date(year, m + 1, 1)


def feature_at(history: list[Vintage], origin: datetime, quarterly: bool):
    """Latest complete YoY index change. Never extrapolate partial quarter averages."""
    points = vintage_at(history, origin)
    boundary = origin.astimezone(UTC).date().replace(day=1)
    width = 3 if quarterly else 1
    last = max((d for d in points if d < boundary), default=None)
    if last is None:
        return None
    start = last.replace(month=((last.month - 1) // 3) * 3 + 1) if quarterly else last
    partial = False
    if quarterly and (shift(start, 3) > boundary or any(shift(start, i) not in points for i in range(width))):
        partial = True
        start = shift(start, -width)
    months = [shift(start, i) for i in range(width)]
    prior = [shift(d, -12) for d in months]
    if any(d not in points for d in months + prior):
        return None
    old = mean(points[d].value for d in prior)
    if old <= 0:
        return None
    return {
        "yoy": float(mean(points[d].value for d in months) / old - 1),
        "months": months,
        "prior": prior,
        "partial_excluded": partial,
        "age_days": (boundary - months[-1]).days,
        "release_keys": [points[d].release_key for d in months + prior],
    }


def evaluate(target: list[Vintage], predictor: list[Vintage], scoring: dict[date, float], quarterly: bool):
    """At each target-period start fit YoY on historical as-issued features and then-known labels."""
    examples = []
    results = []
    skipped = {"missing_information": 0, "short_training": 0, "singular": 0}
    for period, actual in sorted(scoring.items()):
        cutoff = datetime.combine(period, datetime.min.time(), UTC)
        known = vintage_at(target, cutoff)
        feature = feature_at(predictor, cutoff, quarterly)
        anchor = known.get(shift(period, -12))
        if feature is None or not anchor or anchor.value <= 0:
            skipped["missing_information"] += 1
            continue
        train = [(x, float(known[d].value) / a - 1) for d, x, a in examples if d in known]
        examples.append((period, feature["yoy"], float(anchor.value)))
        if len(train) < (8 if quarterly else 18):
            skipped["short_training"] += 1
            continue
        x, y = np.array(train).T
        beta, _, rank, _ = np.linalg.lstsq(np.column_stack((np.ones_like(x), x)), y, rcond=None)
        if rank != 2:
            skipped["singular"] += 1
            continue
        prediction = float(anchor.value) * (1 + beta[0] + beta[1] * feature["yoy"])
        if not np.isfinite(prediction):
            raise ValueError("Nonfinite forecast")
        results.append(
            dict(
                origin=cutoff,
                target=period,
                feature=feature,
                anchor_release=anchor.release_key,
                training_count=len(train),
                point=float(prediction),
                seasonal_naive=float(anchor.value),
                actual=actual,
            )
        )
    n = len(results)
    summary = {
        "eligible": n,
        "policy": "point_in_time",
        "actual_policy": "latest",
        "skipped": skipped,
        "rankable": n >= MIN_ORIGINS_RANK,
        "rows": results,
    }
    if n >= MIN_ORIGINS_EVALUATE:
        for key in ("point", "seasonal_naive"):
            summary[key + "_mae"] = mean(abs(r[key] - r["actual"]) for r in results)
    return summary
