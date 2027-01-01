"""Exercise the local story against the verified FIX1 regression snapshot."""

import csv
import sys

from playwright.sync_api import Page, expect, sync_playwright


def check(page: Page, origin: str) -> None:
    requests: list[str] = []
    messages: list[str] = []
    page.on("request", lambda r: requests.append(r.url + (r.post_data or "")))
    page.on("console", lambda m: messages.append(m.text))
    page.goto(origin + "/intelligence")
    expect(page.locator("[data-topic=cpi]")).to_be_visible(timeout=20000)
    for key in ("gdp", "cpi", "wpi", "iip"):
        page.goto(origin)
        card = page.get_by_test_id(f"card-{key}")
        card.wait_for()
        headline = card.locator("strong").inner_text()
        card.press("Enter")
        topic = page.locator(f"[data-topic={key}]")
        expect(topic).to_be_visible(timeout=20000)
        expect(topic.locator(".chapter")).to_have_count(3)
        expect(topic.locator(".context")).to_contain_text(headline)
        expect(topic.locator(".context a")).to_have_attribute("href", f"/indicators/{key}")
        topic.get_by_text("Historical chart, calculations & CSV", exact=True).tap()
        slider = topic.locator("input[aria-label^='Inspect']").first
        assert headline in slider.get_attribute("aria-valuetext")
        with page.expect_download() as event:
            topic.get_by_text("Download observations CSV").tap()
        with event.value.path().open(encoding="utf-8-sig", newline="") as data:
            latest = list(csv.DictReader(data))[-1]
        assert latest["indicator"] == key
        assert latest["version"] == latest["release"]
        assert abs(float(latest["headline"]) - float(headline.rstrip("%"))) <= 0.005
        page.reload()
        expect(topic).to_be_visible(timeout=20000)
    page.goto(origin + "/intelligence/explorer")
    expect(page.locator(".econ > section")).to_have_count(5)
    expect(page.locator("#gdp-analysis, #revisions, .life, main aside")).to_have_count(0)
    for i, headline in enumerate(["7.9%", "6.17%", "11.92%", "2.8%"]):
        page.locator(".econTabs button").nth(i).tap()
        expect(page.locator(".econMetric strong")).to_have_text(headline)
        chart = page.locator(".econPlot input").first
        assert headline in (chart.get_attribute("aria-valuetext") or "")
        chart.press("ArrowLeft")
        expect(page.locator(".econMetric")).to_contain_text("Historical")
        page.get_by_text("Latest reading", exact=True).tap()
        expect(page.locator(".econMetric strong")).to_have_text(headline)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.get_by_text("5 years", exact=True).tap()
    expect(page.locator("#money")).to_contain_text("1,257.74")
    page.get_by_text("Same money", exact=True).tap()
    expect(page.locator("#money")).to_contain_text("795.07")
    value = "876543.22"
    page.locator("#money input").fill(value)
    with page.expect_download() as event:
        page.get_by_text("Download CSV", exact=True).tap()
    with event.value.path().open(encoding="utf-8-sig", newline="") as data:
        exported = {row["indicator"]: row for row in csv.DictReader(data)}
    assert exported["cpi"]["rupees"] == value
    stores = page.evaluate("JSON.stringify([localStorage,sessionStorage])")
    assert value not in str([requests, messages, stores, page.context.cookies(), page.url])
    page.get_by_text("Show more questions", exact=True).tap()
    expect(page.locator("#learn details")).to_have_count(10)
    page.locator("#learn summary").first.press("Enter")
    expect(page.locator("#learn details[open]")).to_have_count(1)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 3140
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in [1440, 390]:
            page = browser.new_page(viewport={"width": width, "height": 844}, has_touch=True)
            page.on("pageerror", lambda error: errors.append(error))
            check(page, f"http://127.0.0.1:{port}")
            page.context.close()
            print(f"Passed at {width} px")
        browser.close()
    assert not errors, f"{len(errors)} page errors"
