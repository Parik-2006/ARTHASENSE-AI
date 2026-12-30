from datetime import date

from pipeline.forecasting.candidate import trigger


def test_training_requires_new_period_or_explicit_review():
    old = date(2026, 10, 1)
    new = date(2026, 11, 1)
    assert trigger(new, old, None) == "new period"
    assert trigger(old, old, None) is None
    assert trigger(old, new, "revision") is None
    assert trigger(old, old, "revision") == "revision"
    assert trigger(old, old, "version") == "version"
    assert trigger(old, None, None) is None
