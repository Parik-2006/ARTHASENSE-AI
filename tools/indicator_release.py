"""Rebuild the detailed-page release using a reviewed official workbook and MoSPI responses.

Run from the repository root with a local OEA XLSX and an empty cache directory.
Uses openpyxl in the offline import environment only. Each edition is pinned.
Review any changes in codes, dates, weights or bases before updating these constants.
"""

import argparse
import calendar
import datetime
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen

import openpyxl

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("book", type=Path)
parser.add_argument("cache", type=Path)
parser.add_argument("--write", action="store_true", help="Replace the reviewed JSON after validation")
args = parser.parse_args()
D = args.cache
D.mkdir(exist_ok=True, parents=True)
dest = Path("apps/web/src/components/indicators/learn")
root = "https://api.mospi.gov.in/api/"


def download(key, url):
    file = D / (key + ".json")
    source = file.with_suffix(".url")
    if not file.exists():
        with urlopen(url, timeout=45) as r:
            data = json.load(r)
        if not data.get("data"):
            raise ValueError("No published data for " + key)
        file.write_text(json.dumps(data), encoding="utf8")
        source.write_text(url, encoding="utf8")
    elif source.exists() and source.read_text().strip() != url:
        raise ValueError("Use a clean cache for the new edition")
    return json.loads(file.read_text(encoding="utf8"))


def pages(name, url):
    count = 0
    first = None
    for j in range(1, 501):
        key = name + (str(j) if j > 1 or name == "prior" else "s" if name == "state" else "")
        path = url + ("&page=" + str(j) if j > 1 or name in ("prior", "i") else "")
        obj = download(key, path)
        meta = obj["meta_data"]
        if first is None:
            first = meta["totalRecords"]
        if first != meta["totalRecords"] or int(meta["page"]) != j:
            raise ValueError("Inconsistent API paging")
        count += len(obj["data"])
        if j == meta["totalPages"]:
            break
    if count != first:
        raise ValueError("Incomplete release")


c = root + "cpi/getCPIData?base_year=2024&series=Current&year=2026&limit=100"
pages("div", c + "&state_code=1&sector_code=3")
pages("state", c + "&division_code=0")
pages("prior", c.replace("year=2026", "year=2025") + "&state_code=1&sector_code=3")
pages("i", root + "iip/getIipData?base_year=2022-23&frequency=Monthly&year=2026&limit=200")
for j in [1, 5, 9, 10, 11, 12, 13, 14, 15]:
    url = root + "nas/getNASData?base_year=2022-23&series=Current&frequency_code=Quarterly"
    url += (
        "&indicator_code=" + str(j) + "&Format=JSON&limit=200&page=1"
        if j <= 5
        else "&Format=JSON&limit=200&indicator_code=" + str(j)
    )
    obj = download(("n" if j <= 5 else "nas") + str(j), url)
    if len(obj["data"]) != (162 if j == 1 else 18):
        raise ValueError("Review updated quarterly coverage")


def load(k):
    return json.loads((D / (k + ".json")).read_text())


def read(k):
    return load(k)["data"]


root = "https://api.mospi.gov.in/api/"
d = {k: [] for k in ["cpi", "wpi", "iip", "gdp"]}


def add(k, n, name, group, value, rate, photo, url, weight=None, code=""):
    def num(v):
        return float(v) if v not in (None, "", "NA", "-") else None

    d[k].append(
        dict(
            n=n,
            name=name,
            group=group,
            value=num(value),
            rate=num(rate),
            photo=photo,
            url=url,
            weight=weight,
            code=code,
        )
    )


def month(x):
    return int(x["year"]) * 12 + list(calendar.month_name).index(x["month"]) - 1


for f in sorted([*D.glob("div*.json"), *D.glob("state*.json")]):
    for x in read(f.stem):
        if x["base_year"] != "2024":
            raise ValueError()
        if f.name.startswith("state"):
            name = x["state"]
            group = x["sector"]
            pic = "fields"
        else:
            if len(str(x["code"])) != 2:
                continue
            group = "Divisions"
            name = x["division"]
            pic = dict(
                zip(
                    ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "13"],
                    [
                        "market",
                        "retail",
                        "garment",
                        "home",
                        "retail",
                        "health",
                        "fuel",
                        "tech",
                        "city",
                        "school",
                        "dine",
                        "retail",
                    ],
                    strict=True,
                )
            )[x["code"]]
        add(
            "cpi", month(x), name, group, x["index"], x["inflation"], pic, (D / (f.stem + ".url")).read_text()
        )
for j, k in enumerate(["i", "i2", "i3"], 1):
    for x in read(k):
        if x["type"] == "General":
            continue
        name = x["sub_category"] or x["category"]
        group = x["category"] if x["sub_category"] else x["type"]
        pic = next(
            (
                p
                for term, p in [
                    ("Water", "water"),
                    ("Electric", "utility"),
                    ("Gas", "utility"),
                    ("Mining", "mine"),
                    ("Primary", "mine"),
                    ("Capital", "machines"),
                    ("Intermediate", "steel"),
                    ("Infrastructure", "build"),
                    ("Durables", "assembly"),
                    ("Non-durables", "retail"),
                    ("Motor", "body"),
                    ("Food", "market"),
                    ("pharmaceutical", "health"),
                    ("Apparel", "garment"),
                    ("Textiles", "garment"),
                    ("Computer", "tech"),
                    ("Metal", "steel"),
                    ("Manufacturing", "plant"),
                ]
                if term in name
            ),
            "industrial",
        )
        add(
            "iip",
            month(x),
            name,
            group,
            x["index"],
            x["growth_rate"],
            pic,
            root + "iip/getIipData?base_year=2022-23&frequency=Monthly&year=2026&limit=200&page=" + str(j),
        )
for j in [1, 5, 9, 10, 11, 12, 13, 14, 15]:
    rows = read("n" + str(j) if j < 9 else "nas" + str(j))
    url = (
        root
        + "nas/getNASData?base_year=2022-23&series=Current&frequency_code=Quarterly&indicator_code="
        + str(j)
        + "&Format=JSON&limit=200&page=1"
    )
    for x in rows:
        n = int(x["year"][:4]) * 12 + int(x["quarter"][1]) * 3
        name = x.get("industry") or x["indicator"]
        pic = next(
            (
                p
                for term, p in [
                    ("Agriculture", "fields"),
                    ("Mining", "mine"),
                    ("Manufacturing", "mill"),
                    ("Electricity", "utility"),
                    ("Construction", "build"),
                    ("Trade", "truck"),
                    ("Public", "school"),
                ]
                if name.startswith(term)
            ),
            {
                9: "build",
                10: "retail",
                11: "school",
                12: "industrial",
                13: "bank",
                14: "port",
                15: "port",
            }.get(j, "city"),
        )
        add(
            "gdp",
            n,
            name,
            "GVA" if j == 1 else "Demand" if j > 5 else "Real",
            x["constant_price"],
            None,
            pic,
            url,
            code=str(j),
        )
        if j == 5:
            add("gdp", n, name, "Nominal", x["current_price"], None, pic, url)
book = args.book
edition = json.loads((dest / "../../intelligence/story/commodity.json").resolve().read_text(encoding="utf8"))
if hashlib.sha256(book.read_bytes()).hexdigest() != edition["digest"]:
    raise ValueError("Unexpected OEA workbook")
rows = list(openpyxl.load_workbook(book, read_only=True, data_only=True).active.values)
pics = {
    "1101010102": "fields",
    "1101020102": "market",
    "1201010100": "mine",
    "1203000000": "utility",
    "1204010001": "fuel",
    "1301060004": "fields",
    "1304010001": "garment",
}
for r in rows[1:]:
    if r[0] == "Major Group":
        g = r[1]
    if r[0] != "Item" and r[2] not in pics:
        continue
    if r[2] not in pics and not any(y in r[1].lower() for y in ["steel", "portland cement"]):
        continue
    for a, v in enumerate(r[4:], 4):
        if a < 16 or not r[a - 12] or not v:
            continue
        dt = datetime.datetime.strptime(rows[0][a], "%b-%y")
        add(
            "wpi",
            dt.year * 12 + dt.month - 1,
            r[1].strip(),
            g,
            v,
            (v / r[a - 12] - 1) * 100,
            pics.get(r[2], "steel" if "steel" in r[1].lower() else "build"),
            edition["source"],
            r[3],
            r[2],
        )
for k, rs in d.items():
    print(k, len(rs), len(set(x["name"] for x in rs)), sum(x["rate"] is None for x in rs))
    if len(rs) != len(set((x["n"], x["group"], x["name"], x["code"]) for x in rs)):
        raise ValueError("Duplicate component observation")
links = list(dict.fromkeys(x["url"] for rs in d.values() for x in rs))
for rs in d.values():
    for x in rs:
        x["url"] = links.index(x["url"])

records = dict(data=d, links=links)
old = {}
for p in D.glob("prior*.json"):
    for r in json.loads(p.read_text())["data"]:
        if not r["group"] and not r["item"] and not r["class"] and (r["code"] is None or len(r["code"]) == 2):
            old[(list(calendar.month_name).index(r["month"]), r["division"])] = (
                float(r["index"]),
                p.with_suffix(".url").read_text(),
            )
# MoSPI CPI, November 2026, division weights in percent. Match by published division name.
weights = {
    "Food and beverages": 36.75,
    "Paan, tobacco and intoxicants": 2.99,
    "Clothing and footwear": 6.38,
    "Housing, water, electricity, gas and other fuels": 17.66,
    "Furnishings, household equipment and routine household maintenance": 4.47,
    "Health": 6.1,
    "Transport": 8.8,
    "Information and communication": 3.61,
    "Recreation, sport and culture": 1.52,
    "Education services": 3.33,
    "Restaurants and accommodation services": 3.35,
    "Personal care, social protection and miscellaneous goods and services": 5.04,
}
for m in range(1, 12):
    rs = [r for r in records["data"]["cpi"] if r["group"] == "Divisions" and r["n"] % 12 == m - 1]
    if len(rs) != 12 or {r["name"] for r in rs} != set(weights):
        raise ValueError("Unexpected CPI divisions")
    total, url = old[m, "CPI (General)"]
    national = next(
        r
        for r in records["data"]["cpi"]
        if r["group"] == "Combined" and r["name"] == "All India" and r["n"] % 12 == m - 1
    )
    for r in rs:
        w = weights[r["name"]]
        prior, link = old[m, r["name"]]
        r.update(weight=w, priorLevel=prior, priorTotal=total, priorSource=link, totalSource=url)
    if abs(sum((r["value"] - r["priorLevel"]) * r["weight"] / total for r in rs) - national["rate"]) > 0.01:
        raise ValueError("CPI contribution check failed")
for r in records["data"]["iip"]:
    if r["group"] == "Sectoral":
        r["weight"] = {
            "Manufacturing": 76.062,
            "Mining & Quarrying": 11.053,
            "Electricity & Gas Supply": 10.865,
            "Water Supply, Sewerage & Waste Management": 2.020,
        }[r["name"]]

target = dest / "observations.json"
if {k: len(items) for k, items in d.items()} != {"cpi": 1342, "wpi": 1856, "iip": 462, "gdp": 324}:
    raise ValueError("Review edition coverage before publishing")
if args.write:
    target.write_text(json.dumps(records, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
elif json.loads(target.read_text(encoding="utf8")) != records:
    raise ValueError("Rebuilt records differ from the reviewed snapshot")
else:
    print("Snapshot matches the reviewed official files.")
