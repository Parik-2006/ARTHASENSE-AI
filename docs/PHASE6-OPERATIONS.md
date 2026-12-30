# Local data operations and deployment preparation

All commands start in the V2 worktree under PowerShell. Use the provisioned development cluster and its private connection files. Keep administrative credentials out of frontend variables, process arguments and logs. The examples set no cloud resources.

## Start

```powershell
Set-Location 'P:\ArthaSense-AI\ArthaSense-v2'
$state = Join-Path $env:LOCALAPPDATA 'ArthaPhase1'
$env:PG_BIN = 'C:\Program Files\PostgreSQL\16\bin'
$python = (Resolve-Path '../ARTHASENSE-AI-final/.venv/Scripts/python.exe').Path
$env:ARTHASENSE_DATABASE_URL = (Get-Content -Raw "$state/official").Trim()
$env:ARTHASENSE_LOCAL_FIXTURES = '0'
$env:ARTHASENSE_CORS_ORIGINS = 'http://127.0.0.1:3000,http://localhost:3000'
& "$env:PG_BIN/pg_ctl.exe" status -D "$state/pg"
```

If stopped, start the verified project cluster once.

```powershell
& "$env:PG_BIN/pg_ctl.exe" start -D "$state/pg" -l "$state/pg.log" -o "-h 127.0.0.1 -p 55432" -w
```

In the configured backend terminal check identity, migrations and data before serving.

```powershell
& $python -m db.verify_target
& $python -m db.migrate --status
& $python -m uvicorn app.main:app --app-dir services/api --host 127.0.0.1 --port 8000 --no-access-log
```

Use a separate frontend terminal without database access.

```powershell
Set-Location 'P:\ArthaSense-AI\ArthaSense-v2\apps\web'
$env:ARTHASENSE_API_URL = 'http://127.0.0.1:8000'
$env:NEXT_PUBLIC_ARTHASENSE_LOCAL_FIXTURES = '0'
$env:NEXT_TELEMETRY_DISABLED = '1'
npm.cmd run dev -- --hostname 127.0.0.1 --port 3000
```

Verify /health/ready on 8000 and /status on 3000. For a local production trial run npm.cmd run build and then npm.cmd run start -- --hostname 127.0.0.1 --port 3001. Stop each foreground application with Ctrl+C. Confirm the identity of any background process before stopping it. For a planned database shutdown after clients have disconnected run the following in the configured terminal. Repeat startup to restart.

```powershell
& "$env:PG_BIN/pg_ctl.exe" stop -D "$state/pg" -m fast -w
```

## Scheduled previews

A private operator process can invoke this one-shot command once a day after 18:00 India time. A possible future schedule is 12:45 UTC. No timer is installed. Default 72 hours between checks per source with a separate release window. Previous error state limits retries. A busy database returns exit 3. Use a persistent private state path. Keep one scheduler separate from API workers.

```powershell
& $python -m pipeline.ingest.schedule --state "$state/6jobs.sqlite" --interval IIP=48
& $python -m pipeline.ingest.schedule --state "$state/6jobs.sqlite" --history
& $python -m pipeline.ingest.monitor --years-back 1
& $python -m pipeline.ingest.monitor --only iip:2022-23 --years-back 0
```

A failed target requires review. Check the response type, counts and collected release against the official document. A preview does not modify economic evidence. Do not advance an indicator by date alone.

## Backup and rehearsal

Take a fresh local backup before applying an update. Archive data/evidence and data/exports/prospective separately and verify the artifact checksums. The dump includes references to those files. Protect the private backup directory with account-level access controls.

```powershell
$copy = Join-Path $state ("backup-" + (Get-Date -Format 'yyyyMMdd-HHmmss'))
& $python -m db.recovery $copy
```

Use a new empty rehearsal cluster. The restore command refuses to overwrite an existing database. Retain the earlier rehearsal cluster separately. Obtain a random, unique local password in a restricted file outside Git. The following uses a newly generated value in a fresh directory. Check that port 55439 is unused first.

```powershell
$lab = "$copy/lab"
New-Item -ItemType Directory -Path $lab -ErrorAction Stop
& $python -c "import secrets;print(secrets.token_hex(24))" | Set-Content "$lab/key" -Encoding ascii
& "$env:PG_BIN/initdb.exe" -D "$lab/data" -U rehearsal --pwfile="$lab/key" --auth=scram-sha-256 --encoding=UTF8 --locale=C
& "$env:PG_BIN/pg_ctl.exe" start -D "$lab/data" -l "$lab/log" -o "-h 127.0.0.1 -p 55439" -w
$env:ARTHA_RESTORE_URL = 'postgresql://rehearsal:' + (Get-Content -Raw "$lab/key").Trim() + '@127.0.0.1:55439/artha_rehearsal'
& $python -m db.recovery $copy --restore-test
```

Stop on any error. The training CLI intentionally accepts only that isolated database. In a dedicated rehearsal shell use the restored URL for the monitor. A new run can import public data only into that clone. Check the reported release key and review changed values before proceeding.

```powershell
$env:ARTHASENSE_DATABASE_URL = $env:ARTHA_RESTORE_URL
& $python -m pipeline.ingest.monitor --only iip:2022-23 --years-back 0 --apply
& $python -m pipeline.ingest.monitor --publications docs/releases/iip-2026-11.csv
& $python -m pipeline.forecasting.candidate iip
```

Use the fingerprint from a justified preview with --train REVIEWED_FINGERPRINT. For an approved revision or version change include --approve revision or --approve version in both calls. Candidate study results remain isolated. Stop the rehearsal cluster when finished.

```powershell
& "$env:PG_BIN/pg_ctl.exe" stop -D "$lab/data" -m fast -w
```

## Reviewed import and reconciliation

In the configured local development shell, verify the database again. The following example pins the November IIP release. Replaying it on unchanged data should insert nothing. Replace both the release and the reviewed register for future updates. Never automatically infer a publication date.

```powershell
& $python -m db.verify_target
& $python -m pipeline.ingest.monitor --only iip:2022-23 --years-back 0 --apply --expect-release mospi-iip-2022-23-all-2026-2026-0ce423818c4f5879
if ($LASTEXITCODE) { throw 'Check release and transaction status' }
& $python -m pipeline.ingest.monitor --publications docs/releases/iip-2026-11.csv --apply
if ($LASTEXITCODE) { throw 'Review publication evidence' }
Push-Location services/api
try {
  & $python -m app.reconcile
  & $python -m app.reconcile --record
} finally { Pop-Location }
```

Compare original row fingerprints, release totals and prospective outcomes before accepting. Never run the destructive isolated test fixture against the application. Set ARTHASENSE_TEST_DATABASE_URL from the separate artha_test file only in a test terminal.

## Future deployment template

Use separate projects and private credentials per environment. Frontend gets only the API base URL, the disabled fixture flag and local fonts. Run the API with a read-only database role, verified PostgreSQL TLS and an explicit HTTPS frontend origin. Keep imports, migration credentials, the private scheduler, candidate compute and backups off the public server. The current recovery and candidate tools intentionally reject hosted targets. A separate approved transfer plan is required. Neither public publishing nor remote scheduling is part of this local procedure.
