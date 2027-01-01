"""ArthaSense AI read-only API.

Every endpoint is read-only (forecasting runs offline). The Next.js frontend calls this API from its
server, so browsers normally never reach it directly; CORS is still configured explicitly (an allow-list
from ARTHASENSE_CORS_ORIGINS, never a wildcard) for any browser client that does.
"""

import logging
import os
import re
from typing import Literal

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from app import __version__
from app.config import get_settings, parse_cors_origins
from app.data_status import router as data_status_router
from app.db import DbStatus, check_database
from app.forecasting import router as forecasting_router
from app.indicators import router as indicators_router


class DatabaseHealth(BaseModel):
    status: DbStatus
    detail: str | None = None


class Health(BaseModel):
    status: Literal["ok", "degraded"]
    service: str = "arthasense-api"
    version: str = __version__
    database: DatabaseHealth


class Alive(BaseModel):
    status: Literal["ok"] = "ok"
    service: str = "arthasense-api"


def _health() -> Health:
    settings = get_settings()
    db = check_database(settings.database_url, settings.db_connect_timeout_s)
    return Health(
        status="ok" if db.status == "ok" else "degraded",
        database=DatabaseHealth(
            status=db.status,
            detail="PostgreSQL available" if db.status == "ok" else "Service unavailable. Retry later.",
        ),
    )


def create_app() -> FastAPI:
    app = FastAPI(
        title="ArthaSense AI API",
        version=__version__,
        description="Read-only access to official Indian economic data, stored forecasts and scores.",
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=parse_cors_origins(get_settings().cors_origins),
        allow_credentials=False,  # no cookies or auth headers are used
        allow_methods=["GET", "HEAD", "OPTIONS"],  # the API is read-only
        allow_headers=["Accept", "Content-Type"],
        max_age=600,
    )
    from app.research import router as research_router

    app.include_router(research_router)
    app.include_router(indicators_router)
    app.include_router(forecasting_router)
    app.include_router(data_status_router)

    @app.exception_handler(RequestValidationError)
    async def invalid_request(request: Request, exc: RequestValidationError):
        return JSONResponse({"detail": "Invalid request parameters."}, status_code=422)

    @app.middleware("http")
    async def protect_diagnostics(request: Request, call_next):
        try:
            response = await call_next(request)
            if os.getenv("ARTHASENSE_LOCAL_FIXTURES") == "1":
                response.headers["X-ArthaSense-Data"] = "Local preview - GDP is synthetic"
        except Exception as exc:
            logging.getLogger("arthasense.api").error("Request failed (%s)", type(exc).__name__)
            response = JSONResponse({"detail": "Service unavailable. Retry later."}, status_code=500)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["X-Frame-Options"] = "DENY"
        if request.url.path == "/healthz":
            commit = os.getenv("RENDER_GIT_COMMIT", "")
            if re.fullmatch(r"[0-9a-f]{40}", commit):
                response.headers["X-ArthaSense-Commit"] = commit
        if request.url.path.startswith(("/health", "/api/")):
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.get("/healthz", response_model=Alive, tags=["health"])
    def healthz() -> Alive:
        """Cheapest possible liveness probe: no database access. Use this for the host's health check."""
        return Alive()

    @app.get("/health", response_model=Health, tags=["health"])
    def health() -> Health:
        """Liveness plus database state: always 200 while the process is up."""
        return _health()

    @app.get("/health/ready", response_model=Health, tags=["health"])
    def ready(response: Response) -> Health:
        """Readiness: 503 unless the database is reachable."""
        h = _health()
        if h.status != "ok":
            response.status_code = 503
        return h

    return app


app = create_app()
