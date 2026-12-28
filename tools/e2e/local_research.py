"""Optional Playwright smoke test against the running local V2 application."""

import csv
import math
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

BASE = "http://127.0.0.1:3000"


def check(page, width):
    page.set_viewport_size({"width": width, "height": 840})
    page.goto(BASE + "/forecasting/comparison?indicator=cpi&view=research")
    for code in ("WPI", "GDP", "IIP", "CPI"):
        indicator = page.get_by_role("radio", name=code, exact=True)
        indicator.click()
        expect(indicator).to_be_checked(timeout=20000)
        horizons = page.locator("[data-tour=fc-horizon] [role=radio]")
        expected = [1, 2, 4] if code == "GDP" else [1, 3, 6, 12]
        expect(horizons).to_have_count(len(expected))
        for i, value in enumerate(expected):
            option = horizons.nth(i)
            option.click()
            expect(option).to_be_checked(timeout=20000)
            query = parse_qs(urlsplit(page.url).query)
            assert query["indicator"] == [code.lower()]
            assert option.inner_text().split()[0] == str(value)
            assert query["horizon"] == [str(value)]
            expect(page.get_by_text("Comparison unavailable")).to_have_count(0)
        horizons.last.press("Home")
        expect(horizons.first).to_be_checked(timeout=20000)
    page.goto(BASE + "/scenarios?indicator=cpi")
    rate = page.get_by_label("Alternative A (%)", exact=True)
    rate.fill("10")
    expect(page).to_have_url(BASE + "/scenarios?indicator=cpi&a=10")
    with page.expect_download() as event:
        page.get_by_text("Download scenario CSV", exact=True).click()
    with event.value.path().open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    assert len(rows) == 25
    assert math.isclose(float(rows[-1]["A"]), 1.21 * float(rows[0]["initial"]))
    page.get_by_text("Next rows", exact=True).first.click()
    expect(page.get_by_text("Previous rows", exact=True).first).to_be_enabled()
    page.get_by_text("Reset assumptions", exact=True).click()
    expect(rate).to_have_value("2")
    print(f"Passed comparison and scenario checks at {width}px")


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome")
        page = browser.new_page()
        page.route(
            "**/*",
            lambda route: (
                route.continue_() if urlsplit(route.request.url).hostname == "127.0.0.1" else route.abort()
            ),
        )
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        for width in (1366, 360):
            check(page, width)
        browser.close()
        assert not errors, errors


if __name__ == "__main__":
    main()
