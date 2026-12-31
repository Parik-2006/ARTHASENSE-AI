"""Extract only the five identified series from the dated OEA WPI workbook."""

import hashlib
import json
import re
import sys
from datetime import datetime
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

SOURCE = "https://eaindustry.nic.in/indx_download_2223/wpi_monthly_index_202612.xlsx"
CODES = {
    "1000000000": "All Commodities",
    "1301080001": "Biscuits/Cookies",
    "1305020002": "Unisex Readymade Garments-Knitted (All Type)",
    "1301060004": "Rice (other than basmati)",
    "1306030007": "Footwear with upper of textile material",
}


def extract(path):
    with ZipFile(path) as z:
        strings = [
            "".join(item.itertext()) for item in ElementTree.fromstring(z.read("xl/sharedStrings.xml"))
        ]
        sheet = ElementTree.fromstring(z.read("xl/worksheets/sheet1.xml"))
    headers = {}
    rows = {}
    for row in sheet.findall(".//{*}row"):
        cells = {}
        for c in row.findall("{*}c"):
            value = c.findtext("{*}v")
            if value:
                cells[re.sub(r"\d", "", c.get("r"))] = strings[int(value)] if c.get("t") == "s" else value
        if not headers:
            headers = {
                key: datetime.strptime(v, "%b-%y").strftime("%Y-%m-01")
                for key, v in cells.items()
                if key not in {"A", "B", "C", "D"}
            }
            continue
        code = cells.get("C")
        if code not in CODES:
            continue
        if code in rows or cells["B"].strip() != CODES[code]:
            raise ValueError("Unexpected series definition")
        values = [float(cells[k]) if k in cells else 0 for k in headers]
        rows[code] = [v if v > 0 else None for v in values]
    dates = list(headers.values())
    expected = [f"{2023 + m // 12}-{m % 12 + 1:02}-01" for m in range(3, 47)]
    if len(rows) != 5 or dates != expected:
        raise ValueError("Unexpected WPI workbook")
    return dict(
        source=SOURCE,
        base="2022-23",
        digest=hashlib.sha256(path.read_bytes()).hexdigest(),
        dates=dates,
        series=[dict(code=k, title=v, values=rows[k]) for k, v in CODES.items()],
    )


if __name__ == "__main__":
    data = extract(Path(sys.argv[1]))
    output = Path(__file__).resolve().parents[1] / "apps/web/src/components/intelligence/story/commodity.json"
    output.write_text(json.dumps(data, indent=2) + "\n", encoding="utf8")
