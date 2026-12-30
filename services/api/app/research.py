# ruff: noqa: E501 (SQL projections)
"""Read-only economic research projections over archived, source-backed rows."""

import hashlib
from datetime import date, datetime
from typing import Annotated, Literal

import psycopg
from fastapi import APIRouter, HTTPException, Query
from psycopg.rows import dict_row
from pydantic import BaseModel

from app.config import get_settings
from app.db import connect

router = APIRouter(prefix="/api/v1/research", tags=["research"])
Code = Literal["cpi", "wpi", "iip", "gdp"]
CURRENT = {
    "cpi": "mospi.cpi.2024.current.all_india.combined.general.index",
    "wpi": "mospi.wpi.2022-23.india.all_commodities.index",
    "iip": "mospi.iip.2022-23.india.general.index",
    "gdp": "mospi.nas.2022-23.india.gdp.real.level",
}
PRIOR = {
    "cpi": CURRENT["cpi"].replace(".current.", ".back."),
    "iip": CURRENT["iip"].replace("2022-23", "2011-12"),
    "wpi": CURRENT["wpi"].replace("2022-23", "2011-12"),
}
FACTORS = {"wpi": 1.53, "iip": 1.3834}


class Observation(BaseModel):
    series: str
    period: date
    original: float
    value: float
    unit: str
    original_base: str
    base: str
    frequency: str
    source: str
    release: str
    published: datetime | None
    retrieved: datetime
    classification: str | None
    kind: str
    divisor: float | None


class History(BaseModel):
    snapshot: str
    history: list[Observation]
    revisions: list[Observation]
    sectors: list[Observation]


class Point(BaseModel):
    origin: date
    target: date
    step: int
    prediction: float
    actual: float | None
    lo80: float | None
    hi80: float | None
    lo95: float | None
    hi95: float | None
    method: str | None
    status: str
    publication: datetime | None = None
    release: str | None = None
    error: float | None = None


class Run(BaseModel):
    id: int
    model: str
    version: str
    suite: str
    horizon: int
    snapshot: str
    origins: str | None
    start: date | None
    cutoff: date | None
    issued: datetime
    kind: str
    state: str
    seed: int | None
    counts: dict[str, int]
    config: str
    metrics: dict[str, float | None]
    rows: list[Point]
    inputs: list[str]


def query(fn, code, **options):
    settings = get_settings()
    if not settings.database_url:
        raise HTTPException(503, "Data unavailable")
    try:
        with connect(settings.database_url, settings.api_connect_timeout_s) as c:
            c.read_only = True
            c.row_factory = dict_row
            c.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ")
            return fn(c, code, **options)
    except psycopg.Error:
        raise HTTPException(503, "Research data unavailable") from None


def public_source(url: str) -> str:
    """Allow only known public selector parameters on MoSPI evidence links."""
    from urllib.parse import parse_qsl, urlencode, urlsplit

    parts = urlsplit(url)
    if parts.scheme != "https" or parts.netloc != "api.mospi.gov.in" or not parts.path.startswith("/api/"):
        raise ValueError("Unexpected source")
    allowed = set(
        [
            "base_year",
            "category_code",
            "division_code",
            "frequency",
            "frequency_code",
            "group_code",
            "indicator_code",
            "limit",
            "major_group_code",
            "page",
            "sector_code",
            "series",
            "state_code",
            "type",
            "year",
        ]
    )
    query = urlencode([(k, v) for k, v in parse_qsl(parts.query) if k in allowed])
    return parts._replace(query=query, fragment="").geturl()


def history(c, code):
    current = CURRENT[code]
    rows = c.execute(
        """
 SELECT s.code series,o.period_date period,o.value original,s.unit,s.frequency,s.base_year original_base,
 a.request_url source,r.release_key release,r.retrieved_at retrieved,p.published_at published,p.classification
 FROM observations o JOIN series s ON s.id=o.series_id JOIN releases r ON r.id=o.release_id
 JOIN LATERAL (SELECT request_url FROM source_artifacts
 WHERE release_id=r.id AND normalized_sha256=r.content_sha256 AND http_status=200
 AND request_url LIKE 'https://api.mospi.gov.in/%%' ORDER BY id LIMIT 1) a ON true
 LEFT JOIN LATERAL (SELECT published_at,classification FROM publication_evidence
 WHERE observation_id=o.id ORDER BY published_at DESC LIMIT 1) p ON true
 WHERE (s.code=ANY(%s) OR (%s AND s.code LIKE 'mospi.nas.2022-23.india.gva.%%.real.level'))
 AND r.release_key !~* '^synthetic' ORDER BY period,r.retrieved_at,r.id,s.code LIMIT 10001
 """,
        ([current, PRIOR.get(code, current)], code == "gdp"),
    ).fetchall()
    if len(rows) > 10000:
        raise HTTPException(422, "Archive exceeds interactive range")
    if not any(r["series"] == current for r in rows):
        raise HTTPException(404, "Current series unavailable")
    join = date(2025, 1, 1) if code == "cpi" else date(2023, 4, 1)
    base = "2024" if code == "cpi" else "2022-23"
    sources = {}
    groups = {}
    for r in rows:
        url = r["source"]
        if url not in sources:
            sources[url] = public_source(url)
        r["source"] = sources[url]
        prior = r["series"] == PRIOR.get(code)
        if prior and r["period"] >= join:
            continue
        if not prior and code != "gdp" and r["period"] < join:
            continue
        divisor = FACTORS.get(code) if prior else None
        r.update(
            value=float(r["original"]) / (divisor or 1),
            divisor=divisor,
            base=base,
            kind=("derived linked" if divisor else "official back") if prior else "official current",
        )
        if divisor:
            r["unit"] = "index (2022-23=100)"
        groups.setdefault((r["period"], r["series"]), []).append(r)
    result = {"history": [], "revisions": [], "sectors": []}
    for (_, series), items in sorted(groups.items()):
        result["sectors" if ".gva." in series else "history"].append(items[-1])
        if len({i["original"] for i in items}) > 1:
            result["revisions"].extend(items)
    digest = hashlib.sha256(str(result).encode()).hexdigest()[:16]
    return History(snapshot=digest, **result)


def reconcile(row, events, issued):
    """One evaluation per distinct documented publication, with immutable issued values."""
    if not events:
        return [{**row, "status": "pending"}]
    dates = [e["publication"] for e in events if e["publication"]]
    seen = set()
    results = []
    for e in events:
        key = (e["publication"], e["actual"], e["classification"])
        if key in seen:
            continue
        seen.add(key)
        status = "unverified"
        if (dates and min(dates) <= issued) or any(
            a.get("captured") and a["captured"] <= issued for a in events
        ):
            status = "excluded"
        elif e["publication"]:
            if e["classification"] in ("final", "revised"):
                if any(
                    a["classification"] in ("provisional", "quick", "quarterly")
                    and a["publication"]
                    and a["publication"] < e["publication"]
                    for a in events
                ):
                    status = "revised"
            elif e["classification"] in ("provisional", "quick", "quarterly"):
                status = "published"
        error = float(row["prediction"] - e["actual"]) if status in ("published", "revised") else None
        results.append({**row, **e, "status": status, "error": error})
    return results


def evidence(c, code, *, before=None, limit=None, issued_only=False):
    # Without explicit pagination, fail closed rather than silently returning a partial comparison.
    cap = limit or 301
    runs = c.execute(
        """
 WITH verified AS MATERIALIZED (
 SELECT DISTINCT l.release_key FROM releases l JOIN source_artifacts a ON a.release_id=l.id
 WHERE l.release_key !~* '^synthetic' AND a.http_status=200 AND a.normalized_sha256=l.content_sha256
 AND a.request_url LIKE 'https://api.mospi.gov.in/%%')
 SELECT r.id,r.model_name model,r.model_version version,coalesce(r.suite,'forecast') suite,r.horizon,r.dataset_fingerprint snapshot,
 r.origins_fingerprint origins,r.training_start start,r.training_cutoff cutoff,r.created_at issued,r.kind,r.status state,
 r.random_seed seed,coalesce(configuration->'origin_counts','{}') counts,
 (configuration->'model')::text config,configuration->'input_releases' inputs,
 coalesce((SELECT jsonb_object_agg(metric,metric_value) FROM scores WHERE run_id=r.id),'{}') metrics
 FROM forecast_runs r JOIN series s ON s.id=r.series_id
 WHERE s.code=%s AND ((s.indicator='GDP' AND s.unit='₹ crore at constant 2022-23 prices' AND s.base_year='2022-23')
 OR (s.indicator IN ('CPI','WPI','IIP') AND s.unit='index (' || s.base_year || '=100)'))
 AND configuration->>'pipeline_version'='2' AND configuration->>'config_set'='v4'
 AND configuration->>'evaluation_policy'='retrospective_latest' AND configuration->>'actual_policy'='latest'
 AND coalesce(configuration#>>'{training_data,base_year}',s.base_year)=s.base_year
 AND jsonb_array_length(configuration->'input_releases')>0
 AND NOT EXISTS (SELECT FROM jsonb_array_elements_text(configuration->'input_releases') k
 WHERE k IS NULL OR k NOT IN (SELECT release_key FROM verified))
 AND r.id < coalesce(%s::bigint,9223372036854775807) AND (NOT %s OR r.kind='forecast')
 ORDER BY r.id DESC LIMIT %s
 """,
        (CURRENT[code], before, issued_only, cap),
    ).fetchall()
    if len(runs) > 300:
        raise HTTPException(422, "Run archive exceeds interactive range")
    if not runs:
        return []
    byid = {r["id"]: dict(r, rows=[]) for r in runs}
    events = {}
    for e in c.execute(
        """SELECT o.period_date target,o.value actual,p.published_at publication,
 p.classification,r.release_key release,r.retrieved_at captured FROM observations o JOIN series s ON s.id=o.series_id
 JOIN releases r ON r.id=o.release_id LEFT JOIN publication_evidence p ON p.observation_id=o.id
 WHERE s.code=%s AND o.period_date > %s AND r.release_key !~* '^synthetic' AND EXISTS(SELECT FROM source_artifacts a
 WHERE a.release_id=r.id AND a.normalized_sha256=r.content_sha256 AND a.http_status=200
 AND a.request_url LIKE 'https://api.mospi.gov.in/%%') ORDER BY p.published_at,r.retrieved_at,r.id""",
        (
            CURRENT[code],
            min((r["cutoff"] for r in runs if r["kind"] == "forecast" and r["cutoff"]), default=date.max),
        ),
    ):
        events.setdefault(e["target"], []).append(e)
    for f in c.execute(
        """SELECT run_id,origin_date origin,target_date target,step,point_forecast prediction,
 actual_value actual,lower_80 lo80,upper_80 hi80,lower_95 lo95,upper_95 hi95,interval_method method
 FROM forecasts WHERE run_id=ANY(%s) AND target_date>origin_date ORDER BY target_date,run_id""",
        (list(byid),),
    ):
        r = byid[f.pop("run_id")]
        if (
            r["kind"] == "forecast"
            and r["state"] == "completed"
            and r["cutoff"]
            and f["target"] > r["cutoff"]
        ):
            r["rows"].extend(reconcile(f, events.get(f["target"], []), r["issued"]))
        elif r["kind"] == "backtest" and f["actual"] is not None:
            r["rows"].append(dict(f, status="retrospective", error=f["prediction"] - f["actual"]))
    return [Run(**r) for r in byid.values()]


@router.get("/{code}/history")
def read_history(code: Code) -> History:
    return query(history, code)


@router.get("/{code}/evidence")
def read_evidence(
    code: Code,
    before: Annotated[int | None, Query(gt=0, le=9223372036854775807)] = None,
    limit: Annotated[int | None, Query(ge=1, le=300)] = None,
    issued_only: bool = False,
) -> list[Run]:
    """Newest first. Use the last returned run ID as the exclusive before cursor."""
    return query(evidence, code, before=before, limit=limit, issued_only=issued_only)
