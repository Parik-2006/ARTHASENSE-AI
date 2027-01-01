"""Refresh local weekly news independently of the statistics API. Python 3.11+."""

import argparse
import json
import re
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.request import urlopen

IST = timezone(timedelta(hours=5, minutes=30))
ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "apps/web/weekly.json"
FEED = "https://www.rbi.org.in/pressreleases_rss.xml"
URL = re.compile(r"https://www\.rbi\.org\.in/scripts/BS_PressReleaseDisplay\.aspx\?prid=\d+", re.I)
# Select known statistical series only. No article text or images are copied.
TOPICS = [
    (
        "lending and deposit rates",
        "Money",
        "The RBI published commercial bank lending and deposit rates.",
        "These rates help households compare borrowing costs with what savings earn.",
    ),
    (
        "monetary policy statement",
        "Money",
        "The RBI issued a monetary policy statement.",
        "Policy decisions can influence interest rates on loans and deposits.",
    ),
    (
        "consumer confidence survey",
        "cpi",
        "The RBI published a survey of consumer confidence.",
        "Household expectations about prices can affect spending plans.",
    ),
    (
        "trade in services",
        "gdp",
        "India released monthly figures for services bought and sold abroad.",
        "Exports of services contribute to domestic output. Imports count separately.",
    ),
    (
        "industrial outlook survey",
        "iip",
        "The RBI reported on business conditions in manufacturing.",
        "Factory expectations provide context for changes in industrial production.",
    ),
    (
        "sectoral deployment of bank credit",
        "iip",
        "The RBI reported how bank lending is spread across sectors.",
        "Manufacturers can use credit to fund machinery or inventories.",
    ),
    (
        "ways and means advances to state",
        "gdp",
        "The RBI reviewed short-term funding for states.",
        "Advances can bridge gaps between tax receipts and public spending.",
    ),
    (
        "international investment position",
        "gdp",
        "The RBI updated India’s overseas assets and liabilities.",
        "These balances measure exposure at one date. GDP measures output over time.",
    ),
    (
        "invisibles",
        "gdp",
        "The RBI released cross-border services, income and transfer data.",
        "This includes money sent home by workers abroad, which can support household budgets.",
    ),
    (
        "sectoral deployment of credit by nbfc",
        "Money",
        "The RBI published lending data for non-bank finance companies.",
        "These lenders provide households and firms with another source of credit.",
    ),
    (
        "india.s balance of payments",
        "gdp",
        "The RBI published the balance of payments.",
        "This shows how trade and financial flows connect India to the rest of the world.",
    ),
    (
        "financial stability report",
        "Money",
        "The RBI released its financial stability assessment.",
        "Banks’ resilience matters for the availability of household credit.",
    ),
    (
        "weekly statistical supplement",
        "Money",
        "The RBI issued its weekly statistical update.",
        "The supplement tracks economic indicators including foreign exchange reserves.",
    ),
]


def collect(data, now, verify):
    items = ET.fromstring(data).findall("./channel/item")
    selected = []
    for pattern, code, what, why in TOPICS:
        for item in items:
            title = " ".join((item.findtext("title") or "").split())
            link = (item.findtext("link") or "").strip()
            if (
                not re.search(pattern, title, re.I)
                or not URL.fullmatch(link)
                or any(x["link"] == link or x["title"].casefold() == title.casefold() for x in selected)
            ):
                continue
            stamp = parsedate_to_datetime(item.findtext("pubDate") or "")
            if stamp.tzinfo is None:
                stamp = stamp.replace(tzinfo=IST)
            if now - timedelta(days=7) <= stamp <= now and verify(link):
                selected.append(
                    dict(
                        title=title,
                        link=link,
                        date=stamp.astimezone(IST).date().isoformat(),
                        code=code,
                        what=what,
                        why=why,
                    )
                )
                break
        if len(selected) == 6:
            break
    return selected


def verify(link):
    try:
        with urlopen(link, timeout=10) as r:
            return (
                r.status == 200
                and r.url.lower() == link.lower()
                and "text/html" in r.headers.get("Content-Type", "")
            )
    except OSError:
        return False


def refresh():
    now = datetime.now(IST)
    with urlopen(FEED, timeout=12) as r:
        articles = collect(r.read(200000), now, verify)
    if not articles:
        raise ValueError("No verified current releases")
    temp = DEST.with_suffix(".tmp")
    temp.write_text(
        json.dumps(dict(updated=now.isoformat(), articles=articles), ensure_ascii=False, indent=2) + "\n",
        encoding="utf8",
    )
    temp.replace(DEST)
    print(len(articles), "verified links", now.isoformat(), flush=True)


def next_run(now):
    target = (now + timedelta(days=(-now.weekday()) % 7)).replace(hour=7, minute=0, second=0, microsecond=0)
    return target if target > now else target + timedelta(days=7)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--watch", action="store_true")
    if not parser.parse_args().watch:
        refresh()
    else:
        while True:
            now = datetime.now(IST)
            target = next_run(now)
            while (remaining := (target - datetime.now(IST)).total_seconds()) > 0:
                time.sleep(min(remaining, 300))
            try:
                refresh()
            except (OSError, ValueError, ET.ParseError):
                print("Refresh failed. Retaining dated collection.", flush=True)
