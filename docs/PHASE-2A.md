# Phase 2A local data and forecasting guide

The official profile uses a dedicated local database with migrations through 0005. Both preview flags must be off. A separate test or demo database can contain fixtures. Never switch a live session between those databases. No data download is required to start the app on the populated profile.

## Acquisition

The pipeline uses public MoSPI JSON from [eSankhyiki](https://esankhyiki.mospi.gov.in/macroindicators?product=cpi&tab=api). These were keyless public reads at zero cost. Store attribution and check provider terms before any redistribution. Preserve original request URLs, response bytes, content hashes and retrieval times locally. Raw data stays out of Git.

| Target | Request | Interpretation |
| --- | --- | --- |
| GDP | [NAS](https://api.mospi.gov.in/api/nas/getNASData) | Quarterly constant-price 2022-23 GDP, ₹ crore. Fiscal Q1 begins in April, Q4 in January of the following calendar year. Keep published YoY and industry GVA distinct. |
| CPI | [Current and back](https://api.mospi.gov.in/api/cpi/getCPIData), [legacy](https://api.mospi.gov.in/api/cpi/getCPIIndex) | Monthly combined general, All India. Join 2024-base Back through Dec 2024 to Current from Jan 2025. Preserve 2012 separately. |
| WPI | [OEA via MoSPI](https://api.mospi.gov.in/api/wpi/getWpiRecords) | All commodities. Use the 2022-23 base from Apr 2023. Prior levels in linked experiments are derived from 2011-12 divided by [1.53](https://eaindustry.nic.in/linking_factor2223.asp). |
| IIP | [MoSPI](https://api.mospi.gov.in/api/iip/getIipData) | General and separate mining, manufacturing and electricity data. Only pre-Apr 2023 general levels in linked experiments use 2011-12 divided by [1.3834](https://microdata.gov.in/nada/index.php/catalog/299/download/6676). |

Older 1993-94 and 2004-05 bases stay separate. No GDP splice, interpolation, inferred early release time or sector reconstruction. The factor metadata is in the research loader and run inputs. The coverage report's database factor count only covers its registry table. Raw charts use current series. WPI YoY is calculated against the same calendar month one year earlier. For a quarterly YoY compare the same fiscal quarter one year earlier. Growth is in percent and differences between growth rates are in percentage points.

## Operating procedure

With a verified local database configured, run from the repository root.

```sh
python -m pipeline.ingest.monitor --only gdp:current --only cpi:current --only wpi:2022-23 --only iip:2022-23 --delay 1
python -m pipeline.ingest.monitor --publications docs/verified-releases.csv
python -m pipeline.ingest.coverage_report --out ../coverage.json
```

Both monitor commands preview changes by default. Append `--apply` to import. Use `--trigger scheduled` for a scheduler invocation. An advisory lock serializes monitor writes. Review source errors, observe provider retry limits and repeat only affected targets. Do not replace missing data with estimates. The history CLI supports bounded backfills, resume and local evidence replay with an independently reviewed digest. Keep original acquisition timestamps. Review parser changes against raw responses before treating differences as economic revisions.

The [release register](verified-releases.csv) records reviewed official documents. Extend it only after checking date, time zone, period, exact headline, classification and any announced next date. An announcement is a schedule, never proof of publication. Unmatched periods must remain unknown. One bulk retrieval can cover many years. Retrieval alone cannot prove an old first release. Coverage warnings about incomplete timestamps should remain visible.

## Evaluation

```sh
python -m pipeline.forecasting.cli suite --name v4 --indicator gdp --save
python -m pipeline.forecasting.cli suite --name v4 --indicator cpi --history linked --save
python -m pipeline.forecasting.cli release-backtest --indicator cpi
python -m pipeline.forecasting.cli release-backtest --indicator gdp
python -m pipeline.forecasting.report --verified --out ../verified
```

Repeat the linked command for WPI and IIP. Use the [V4 definitions](FORECASTS-V4-MODELS.md) for model assumptions. Freeze configurations before scoring. The linked expanding window reserves the entire current segment for sequential evaluation. Past outcomes enter later training windows only after their periods. Revised histories make this retrospective. Compare identical origins within each horizon, history, snapshot and suite. Five origins qualify for reporting and twelve for descriptive ranking. Blank statistics indicate insufficient or undefined evidence.

The experimental release regressions use wholesale price movements as a possible CPI predictor and industrial activity as a partial proxy for GDP. At each target period start in UTC, require known prior labels and lagged predictor releases. Quarterly features compare two complete three-month means one year apart. A partial quarter falls back to a prior complete quarter or missing. Each feature records its component dates, age and release keys. Latest-vintage outcomes are used only for scoring. Absence of eligible real vintages precludes performance claims.

Prospective outcomes compare the original forecast to subsequently documented observations. Keep pending, unverified, previously published and revised results separate. Do not count repeated observations as independent forecasts. Retain the run identifier, model version, snapshot, training window and vintage policy whenever reporting results.
