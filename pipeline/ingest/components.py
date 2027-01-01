"""Local public-data refresh. python -m pipeline.ingest.components [--watch | --force]."""

import argparse
import calendar
import hashlib
import json
import math
import re
import sqlite3
import subprocess
import time
from datetime import datetime
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

from pipeline.ingest.schedule import ACTIVE, IST, tick

HOME = Path.home() / ".arthasense" / "components-v1"
SEED = Path(__file__).resolve().parents[2] / "apps/web/src/components/indicators/learn/observations.json"
OEA = "https://eaindustry.nic.in/"
MOS = "https://api.mospi.gov.in/api/"


def check(ok, why):
    if not ok:
        raise ValueError(why)


def fetch(url):
    check(url.startswith((OEA, MOS)), "Unexpected origin")
    cache = HOME / "cache"
    cache.mkdir(parents=True, exist_ok=True)
    path = cache / hashlib.sha256(url.encode()).hexdigest()
    tmp = path.with_suffix(".part")
    time.sleep(0.4)
    flags = ["-z", str(path)] if path.exists() else []
    result = subprocess.run(
        [
            "curl",
            "-q",
            "-s",
            "--max-time",
            "35",
            "--retry",
            "2",
            "--retry-max-time",
            "75",
            "--max-filesize",
            "20000000",
            "-R",
            *flags,
            "-o",
            str(tmp),
            "-w",
            "%{http_code}",
            url,
        ],
        capture_output=True,
        timeout=115,
    )
    if result.returncode == 0 and result.stdout == b"200":
        tmp.replace(path)
    else:
        check(
            result.returncode == 0 and result.stdout == b"304" and path.exists(),
            "Official download failed " + result.stdout.decode()[:3],
        )
    return path


def pages(url):
    count = 0
    total = None
    for j in range(1, 501):
        link = url + ("&page=" + str(j) if j > 1 or "/iip/" in url else "")
        doc = json.loads(fetch(link).read_bytes())
        meta = doc["meta_data"]
        if total is None:
            total = meta["totalRecords"]
        check(total == meta["totalRecords"] and int(meta["page"]) == j and doc["data"], "Inconsistent paging")
        for item in doc["data"]:
            count += 1
            yield item, link
        if j == meta["totalPages"]:
            break
    check(count == total and count > 0, "Incomplete release")


def monthly(code, year, kind=""):
    url = (
        f"cpi/getCPIData?base_year=2024&series=Current&year={year}&limit=100"
        + ("&division_code=0" if kind == "state" else "&state_code=1&sector_code=3")
        if code == "cpi"
        else f"iip/getIipData?base_year=2022-23&frequency=Monthly&year={year}&limit=200"
    )
    for x, link in pages(MOS + url):
        check(
            int(x["year"]) == year and x["base_year"] == ("2024" if code == "cpi" else "2022-23"),
            "Monthly series changed",
        )
        yield year * 12 + list(calendar.month_name).index(x["month"]) - 1, x, link


def nas(j):
    return (
        MOS + "nas/getNASData?base_year=2022-23&series=Current&frequency_code=Quarterly"
        f"&indicator_code={j}&Format=JSON&limit=200"
    )


def workbook(path):
    with ZipFile(path) as book:
        check(sum(i.file_size for i in book.infolist()) < 50000000, "Oversized workbook")
        strings = [
            "".join(item.itertext()) for item in ElementTree.fromstring(book.read("xl/sharedStrings.xml"))
        ]
        sheet = ElementTree.fromstring(book.read("xl/worksheets/sheet1.xml"))
        for row in sheet.findall(".//{*}row"):
            cells = {}
            for c in row.findall("{*}c"):
                val = c.findtext("{*}v")
                if val is None:
                    continue
                col = 0
                for ch in re.match("[A-Z]+", c.get("r"))[0]:
                    col = 26 * col + ord(ch) - 64
                cells[col] = strings[int(val)] if c.get("t") == "s" else float(val)
            if cells:
                yield [cells.get(i) for i in range(1, max(cells) + 1)]


def wholesale():
    names = re.findall(
        r"indx_download_2223/wpi_monthly_index_\d{6}\.xlsx",
        fetch(OEA + "download_data_2223.asp").read_text(errors="ignore"),
    )
    url = OEA + max(names)
    head, *rows = workbook(fetch(url))
    check(head[:4] == ["Level", "Commodity Name", "Commodity Code", "Commodity Weight"], "Workbook headers")
    dates = [datetime.strptime(s, "%b-%y") for s in head[4:]]
    periods = [x.year * 12 + x.month - 1 for x in dates]
    check(periods == list(range(24279, 24279 + len(dates))), "Unexpected WPI coverage")
    major = [r for r in rows if r[0] == "Major Group"]
    items = [r for r in rows if r[0] == "Item"]
    check(
        len(major) == 3
        and len(items) == len(set(r[2] for r in items)) == 957
        and abs(sum(r[3] for r in items) - 100) < 0.001
        and rows[0][2] == "1000000000",
        "WPI classification changed",
    )
    for j, n in enumerate(periods, 4):
        check(abs(sum(r[3] * r[j] for r in major) / 100 - rows[0][j]) <= 0.101, "WPI major groups")
        for r in rows:
            if j >= len(r) or r[j] is None:
                continue
            check(r[j] > 0 and r[3] > 0, "WPI level or weight")
            yield dict(
                n=n,
                code=r[2] or "food",
                name=r[1].strip(),
                group=r[0] or "Food",
                value=r[j],
                weight=r[3],
                url=url,
                rate=(r[j] / r[j - 12] - 1) * 100 if j >= 16 and r[j - 12] else None,
            )


def number(x):
    return None if x in ("NA", "-", None, "") else float(x)


def import_rows(code, year):
    if code == "wpi":
        yield from wholesale()
    elif code == "gdp":
        for j in (1, 5, *range(9, 16)):
            for x, url in pages(nas(j)):
                check(
                    x["frequency"] == "Quarterly"
                    and x["unit"] == "â‚¹ Crore"
                    and x["base_year"] == "2022-23"
                    and x["series"] == "Current"
                    and x["quarter"] in ("Q1", "Q2", "Q3", "Q4"),
                    "NAS series changed",
                )
                n = int(x["year"][:4]) * 12 + int(x["quarter"][1]) * 3
                name = x.get("industry") or x["indicator"]
                for price in ("constant_price", "current_price"):
                    group = "GVA" if j == 1 else "Real" if j == 5 else "Demand"
                    if price == "current_price":
                        group = "Nominal" if j == 5 else "Nominal " + group
                    yield dict(
                        n=n,
                        name=name,
                        group=group,
                        value=float(x[price]),
                        rate=None,
                        url=url,
                        code="" if group == "Nominal" else str(j),
                    )
    elif code == "iip":
        for y in range(2026, year + 1):
            for n, x, url in monthly(code, y):
                yield dict(
                    n=n,
                    name=x["sub_category"] or x["category"],
                    group=x["category"] if x["sub_category"] else x["type"],
                    value=float(x["index"]),
                    rate=number(x["growth_rate"]),
                    url=url,
                    code="",
                )
    else:
        history = {}
        for y in range(2025, year + 1):
            for n, x, url in monthly(code, y):
                check(
                    x["series"] == "Current" and x["sector"] == "Combined" and x["state"] == "All India",
                    "CPI scope",
                )
                if x["code"] is not None and len(str(x["code"])) != 2:
                    continue
                if any(x[field] for field in ("group", "class", "item")):
                    continue
                name = x["division"]
                check((n, name) not in history, "Duplicate CPI")
                history[n, name] = float(x["index"]), url
                if y > 2025 and x["code"] is not None:
                    prior, link = history[n - 12, name]
                    total, source = history[n - 12, "CPI (General)"]
                    yield dict(
                        n=n,
                        name=name,
                        group="Divisions",
                        value=float(x["index"]),
                        rate=number(x["inflation"]),
                        url=url,
                        code="",
                        priorLevel=prior,
                        priorSource=link,
                        priorTotal=total,
                        totalSource=source,
                    )
            if y > 2025:
                for n, x, url in monthly(code, y, "state"):
                    check(x["division"] == "CPI (General)" and x["series"] == "Current", "CPI state scope")
                    yield dict(
                        n=n,
                        name=x["state"],
                        group=x["sector"],
                        value=float(x["index"]),
                        rate=number(x["inflation"]),
                        url=url,
                        code="",
                    )


def identity(r):
    return (r["group"], r["name"], r["code"])


def validated(code, incoming, old):
    templates = {identity(r): r for r in old}
    selected = {r["code"]: r for r in old}
    seen = set()
    periods = {}
    for r in incoming:
        check(
            math.isfinite(r["value"])
            and (r["value"] > 0 or r["name"] == "Change in Stock")
            and (r["rate"] is None or math.isfinite(r["rate"]) and r["rate"] >= -100),
            "Invalid reading",
        )
        key = (r["n"], identity(r))
        check(key not in seen, "Duplicate observation")
        seen.add(key)
        if code == "wpi":
            if r["code"] not in selected or r["n"] < 24291:
                continue
            t = selected[r["code"]]
            check(
                t["name"] == r["name"]
                and abs(t["weight"] - r["weight"]) < 0.000001
                and r["rate"] is not None,
                "WPI definition changed",
            )
            r = {**r, "group": t["group"]}
        if r["group"].startswith("Nominal ") or r["group"] == "General":
            continue
        t = templates[identity(r)]
        periods.setdefault(r["n"], []).append({**t, **r})
    step = 3 if code == "gdp" else 1
    check(
        sorted(periods) == list(range(min(r["n"] for r in old), max(periods) + 1, step))
        and max(periods) >= max(r["n"] for r in old),
        "Truncated history",
    )
    for n, rows in periods.items():
        check(len(rows) == len(templates) and set(map(identity, rows)) == set(templates), "Incomplete period")
        if code == "cpi":
            rate = next(r["rate"] for r in rows if r["name"] == "All India" and r["group"] == "Combined")
            check(
                abs(
                    sum(
                        (r["value"] - r["priorLevel"]) * r["weight"] / r["priorTotal"]
                        for r in rows
                        if r["group"] == "Divisions"
                    )
                    - rate
                )
                <= 0.01,
                "CPI contributions",
            )
        elif code == "gdp":
            check(
                abs(
                    sum(
                        r["value"] * (-1 if r["name"].startswith("Total Gross") else 1)
                        for r in rows
                        if r["group"] == "GVA"
                    )
                )
                <= 5,
                "GVA total",
            )
        elif code == "iip":
            total = next(r for r in incoming if r["n"] == n and r["group"] == "General")
            check(
                abs(
                    sum(r["weight"] * r["value"] / 100 for r in rows if r["group"] == "Sectoral")
                    - total["value"]
                )
                <= 0.11,
                "IIP total",
            )
    return [r for rows in periods.values() for r in rows]


def baseline(code):
    seed = json.loads(SEED.read_bytes())
    return [{**r, "url": seed["links"][r["url"]]} for r in seed["data"][code]]


def atomic(path, data):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(
        json.dumps(data, allow_nan=False, ensure_ascii=False, separators=(",", ":")), encoding="utf8"
    )
    tmp.replace(path)


def update(code, year):
    folder = HOME / code
    folder.mkdir(parents=True, exist_ok=True)
    active = folder / "active.json"
    previous = (
        json.loads(active.read_bytes())
        if active.exists()
        else dict(rows=baseline(code), revisions=[], version="seed", updated=None)
    )
    before = {(r["n"], identity(r)): r for r in previous["rows"]}
    stamp = datetime.now(IST).isoformat()
    try:
        incoming = list(import_rows(code, year))
        rows = validated(code, incoming, previous["rows"])
        changes = []
        added = 0
        for r in rows:
            prior = before.get((r["n"], identity(r)))
            if prior is None:
                added += 1
            elif any(
                prior.get(k) != r.get(k) for k in ["value", "weight", "rate", "priorLevel", "priorTotal"]
            ):
                changes.append(
                    dict(
                        n=r["n"],
                        name=r["name"],
                        group=r["group"],
                        old=prior["value"],
                        value=r["value"],
                        oldRate=prior["rate"],
                        rate=r["rate"],
                        when=stamp,
                    )
                )
        now = datetime.now(IST).isoformat()
        version = hashlib.sha256(json.dumps(incoming, allow_nan=False).encode()).hexdigest()
        if not (folder / (version + ".json")).exists():
            atomic(folder / (version + ".json"), incoming)
        if previous["version"] != version:
            atomic(folder / (previous["version"] + "-snapshot.json"), previous)
        atomic(
            active,
            dict(
                rows=rows,
                version=version,
                verified=now,
                updated=now if changes or added else previous["updated"],
                revisions=previous["revisions"] + changes,
                attempt=stamp,
                error=False,
            ),
        )
        return dict(new=added, revised=len(changes), unchanged=len(rows) - added - len(changes))
    except Exception as exc:
        atomic(active, {**previous, "attempt": stamp, "error": True})
        print(
            code,
            type(exc).__name__,
            str(exc)[:80] if isinstance(exc, ValueError) else "check failed",
            flush=True,
        )
        return dict(failures=[type(exc).__name__])


def run(force=False):
    now = datetime.now(IST)

    def refresh(target):
        code = target.split(":")[0].lower()
        return update(code, now.year - int(now.month == 1))

    try:
        return tick(HOME / "runs.sqlite", {}, dict.fromkeys(ACTIVE, 0 if force else 24), now, refresh)
    except sqlite3.OperationalError:
        return {"status": "busy"}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--watch", action="store_true")
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()
    while True:
        print(run(args.force), flush=True)
        args.force = False
        if not args.watch:
            break
        time.sleep(3600)
