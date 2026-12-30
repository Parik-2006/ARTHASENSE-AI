# 📈 ArthaSense AI

## V2 local development · Phase 3

Use the development worktree and the isolated official database. The hosted links below describe the earlier deployment. For local data setup see [the data foundation guide](docs/PHASE-2A.md). Keep fixture mode off when checking genuine history. Run the API from the root with `python -m uvicorn app.main:app --app-dir services/api --host 127.0.0.1 --port 8000` after setting the local database URL. In apps/web set ARTHASENSE_API_URL to http://127.0.0.1:8000 and run `npm run dev -- --hostname 127.0.0.1 --port 3000`.

- Visit /status for source history, /forecasting/comparison for common-origin evidence, /report-card for outcomes, /methodology for definitions and /scenarios for assumptions. Tables with more than 24 rows in shared research views paginate locally. Downloads retain the full filtered result.
- GET /api/v1/research/{indicator}/evidence accepts limit (1–300), before (exclusive last run ID) and issued_only. Request explicit pages for large archives. Without a limit, oversized responses fail closed. Keep evaluation cohorts intact when comparing models.
- After a verified sync, run `python -m app.reconcile` from services/api to preview pending and matched counts. Add `--record` to append distinct matched outcomes under data/exports/prospective. Requires the marked loopback development database on 55432. Preserve this ignored directory across rebuilds and back it up privately. HTTP reads do not write events. Multiple revisions can coexist. Re-run after each release to capture intermediate states.
- From the root, optional `python tools/e2e/local_research.py` needs Python Playwright and Chrome plus both local servers. It checks desktop and narrow-screen comparison switches, keyboard navigation, scenario pagination and downloaded arithmetic. Use a separate disposable PostgreSQL test database for pytest. Restart long-running workers after changing installed libraries to refresh version metadata.

> **Indian Economic Intelligence & Evaluated Macroeconomic Forecasting.**
> *Official MoSPI statistics with full provenance, rolling-origin ML backtests, and a public record of forecast accuracy.*

| | URL |
| :--- | :--- |
| **Live Website (Vercel)** | <https://arthasense-ai.vercel.app> |
| **Live API (Render)** | <https://arthasense-ai.onrender.com> (`/healthz`, `/docs`, `/api/v1/...`) |
| **Database (Supabase)** | PostgreSQL 16 (Session pooler, TLS — private URL, never in Git) |

---

## 📖 Project Objective

Macroeconomic dashboards often suffer from poor transparency and unreliable forecasts:
* **Unverified Numbers:** Data is blended across old and new base years without documenting linking factors or revisions.
* **Black-Box Forecasts:** Predictions are shown without backtesting, baselines, uncertainty intervals, or past accuracy records.
* **Live Compute Risk:** Running heavy ML models on page load slows down apps and drives up hosting costs.

**The Solution:**
**ArthaSense AI** separates **offline ingestion & evaluation** from **read-only serving**. Official government series are fetched, validated, SHA-256 snapshotted, and backtested across 8 core models on identical rolling origins — then served at **zero cost** through a lightweight FastAPI backend and Next.js 16 frontend.

---

## ⚙️ Forecasting & Evaluation Methodology

Every indicator index level ($y_t$) is evaluated using **rolling-origin backtesting** across identical origins ($o$) and horizons ($h$):

$$\hat{y}_{o+h \mid o} = f_{\text{model}}\!\left(y_{1:o}\right), \qquad \text{PI}_{1-\alpha} = \left[\hat{y}_{o+h \mid o}^{\text{low}},\; \hat{y}_{o+h \mid o}^{\text{high}}\right]$$

* **Zero Data Leakage:** Future observations never enter training windows; AICc orders and ML features fit strictly on $y_{1:o}$.
* **Strict Eligibility Rules:** Minimum **12 months** of training data and **5 usable origins** to report any metric (fewer than 12 origins is labeled *"indicative, not rankable"*).
* **Index Levels Only:** Official inflation/growth rates are never mixed with or replaced by forecast index levels.
* **Honest Model Set (8 Core Algorithms):**
  * **Baselines:** Naive · Seasonal Naive · Drift
  * **Statistical (AICc):** ETS · ARIMA · SARIMA
  * **ML Direct (v4):** Random Forest · XGBoost
  * **Optional Stubs (Disabled):** Chronos-2 · TimesFM 2.5 *(not installed; zero fabricated outputs)*

---

## 🌍 Official Economic Coverage

ArthaSense AI tracks four official All-India macroeconomic indicators directly from **MoSPI eSankhyiki** (`https://api.mospi.gov.in`):

| Indicator | Base Year & Frequency | Scope & Key Challenge | ArthaSense Solution |
| :--- | :--- | :--- | :--- |
| **📊 CPI** | Base 2024 · Monthly | Current series alone is too short for backtesting. | **Linked History:** Combines official Back series (2013–2024) + Current series with documented linking factors. |
| **🏭 WPI** | Base 2022–23 · Monthly | Headline wholesale price index with regime shifts. | **Revision-Safe:** Immutable SHA-256 snapshots track every update without overwriting history. |
| **⚙️ IIP** | Base 2022–23 · Monthly | Industrial production spans multiple sub-sectors. | **Sector Breakdown:** Stores General + 4 economic sectors separately with index and growth views. |
| **💹 GDP & GVA** | Base 2022–23 · Quarterly | Quarterly seasonality requires distinct lag sets. | **Frequency-Aware:** Automatically applies quarterly seasonality (`m = 4`) and lag features in ML models. |

---

## 📊 Complete Workflow Architecture

![ArthaSense AI - Complete System & Forecasting Workflow Architecture](docs/images/arthasense-architecture.png)

The diagram illustrates the complete end-to-end architecture — from official **MoSPI eSankhyiki** ingestion and **offline rolling-origin ML backtesting** into versioned **PostgreSQL 16 (Supabase)** storage, through the read-only **FastAPI (Render)** service and **Next.js 16 SSR/BFF (Vercel)** dashboard, guarded by GitHub Actions CI and Playwright/reproducibility audits.

---

## 🛠️ Tech Stack

* **Frontend:** Next.js 16, React 19, TypeScript 5, Tailwind CSS 4 *(hosted on Vercel)*
* **Backend API:** Python 3.12, FastAPI, Pydantic v2, psycopg 3 *(read-only, hosted on Render)*
* **Database:** PostgreSQL 16 *(Supabase Session Pooler + TLS in prod, Docker locally)*
* **Forecasting & ML:** NumPy, pandas, SciPy, statsmodels, scikit-learn, XGBoost *(offline CPU-only)*
* **Data Source:** MoSPI eSankhyiki Public REST API (`api.mospi.gov.in`)
* **CI/CD & QA:** GitHub Actions (`ruff`, `pytest`, `ESLint`, `typecheck`, `vitest`, `next build`), Playwright E2E, axe WCAG 2.1 AA

---

## Phase 1 evaluation and local safety

Use separate development and disposable test clusters or roles. Never use the
application URL as the test URL. A new Docker volume runs `db/init/01-test-db.sql`.
For existing installations provision a fresh isolated PostgreSQL instance instead
of repurposing a populated database. As its administrator run that SQL once, then
use the interactive psql command `\password artha_test`. The test role has CREATEDB
only because transfer tests create temporary databases. Restrict it to the disposable
instance. Set ARTHASENSE_TEST_DATABASE_URL in the test shell with explicit loopback
host, port, role artha_test and database arthasense_test. Reset checks the owner,
role privileges and disposable database comment before transactional schema reset.
Set ARTHASENSE_DATABASE_URL separately in the development shell before migrations.
Remote migrations and transfers require independent ARTHASENSE_MIGRATION_HOST or
ARTHASENSE_TRANSFER_HOST respectively. The V4 import requires --confirm-host and
--confirm-db. Historical rollback SQL is rehearsal-only.

Default backtests use the latest stored vintage retrospectively. For single series,
`python -m pipeline.forecasting.cli backtest --indicator wpi --models naive --point-in-time`
uses midnight UTC at the start of the first target period. Training uses only
preceding periods available by then, conservatively taking the later of retrieval
and known publication. Missing windows are skipped, never filled. The recorded
origin date denotes the last training period. Scoring uses latest stored actuals,
not first releases. Revised actuals cannot calibrate historical intervals in this
mode. Linked histories require retrospective mode. Historical availability may be
too sparse for any eligible origin.

MAE and RMSE measure level errors, bias is forecast minus actual, sMAPE uses
absolute magnitudes (two zeros contribute zero), and MASE uses the training
window's mean absolute one-step change, omitting zero scales. Coverage counts
in-band actuals and width measures spread. Five eligible origins permit reporting,
twelve permit ranking on matching snapshots and origins. V4 suites persist exact
backtest experiment references per horizon in existing JSON configuration.
Backtest cutoffs precede the final fit. Missing references, including legacy and
standalone forecasts, do not establish validation. Run the complete V4 suite to
store matching evidence. No schema migration is needed.

## 🚀 How to Run Locally

1. **Clone the Repository**
   ```bash
   git clone https://github.com/Parik-2006/ARTHASENSE-AI.git
   cd ARTHASENSE-AI
   cp .env.example .env   # edit POSTGRES_PASSWORD and database URLs
   ```

2. **Start PostgreSQL 16 (Docker)**
   ```bash
   docker compose up -d db
   ```

3. **Set Up Python Environment & Migrate Database**
   ```bash
   python -m venv .venv
   # Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
   pip install -r requirements-dev.txt
   python -m db.migrate   # reads ARTHASENSE_DATABASE_URL from your shell
   ```

4. **Install Frontend Dependencies**
   ```bash
   cd apps/web && npm ci && cd ../..
   ```

5. **Run API & Web App**
   ```bash
   # Terminal 1 — FastAPI on http://127.0.0.1:8000 (Swagger docs at /docs)
   cd services/api && uvicorn app.main:app --reload

   # Terminal 2 — Next.js on http://localhost:3000
   cd apps/web && npm run dev
   ```

6. **Verify Health & Tests**
   * Open `http://localhost:3000/status` to verify Web, API, and Database are all green.
   * Run offline pipelines:
     ```bash
     python -m pipeline.ingest.cpi --year 2025 --dry-run
     python -m pipeline.forecasting.cli suite --name all --indicator all --save
     python -m pipeline.verify
     ```
   * Run test suites:
     ```bash
     pytest -q && ruff check .
     cd apps/web && npm run lint && npm run typecheck && npm test && npm run build
     ```

---

## ☁️ Deployment

ArthaSense AI runs entirely on **free tiers ($0 cost)**:

1. **Database — Supabase:** Create a PostgreSQL 16 project, copy the **Session Pooler** URL (port `5432`, TLS), run `db.migrate`, and copy verified data via `db.transfer` (dry run first).
2. **Backend API — Render:** Connect the repo (`main`), build with `pip install -r requirements.txt`, start with `uvicorn app.main:app --app-dir services/api --host 0.0.0.0 --port $PORT`, set `ARTHASENSE_DATABASE_URL` and `ARTHASENSE_CORS_ORIGINS`, and use `/healthz` as the health check path.
3. **Frontend — Vercel:** Import `apps/web`, set server-side `ARTHASENSE_API_URL=https://arthasense-ai.onrender.com`, and deploy.

Full step-by-step instructions and environment variables live in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

---

### 📄 License & Attribution

Licensed under the **MIT License** — see [`LICENSE`](LICENSE) and [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).  
*ArthaSense AI is a research and decision-support project, not investment advice.*

## 🤝 Contributing & Issues

This project is open for viewing. **Direct changes to `main` are restricted.**

* **Found a bug?** Please [Open a New Issue](https://github.com/Parik-2006/ARTHASENSE-AI/issues/new) and describe the problem.
* **Want to contribute?** Please Fork the repo and submit a Pull Request (PR) for review. See [`docs/GIT-WORKFLOW.md`](docs/GIT-WORKFLOW.md) for the safe Git routine.
