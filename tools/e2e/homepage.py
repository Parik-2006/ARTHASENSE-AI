"""Local production smoke test. Requires Playwright with Chromium and an official data snapshot."""

import sys

from playwright.sync_api import Page, expect, sync_playwright


def check(page: Page, origin: str) -> None:
    page.goto(origin)
    expect(page.locator("#indicators h2")).to_have_text("How is India doing?")
    expect(page.locator("#outlook, #buy, #compare, #changes, .reader article")).to_have_count(0)
    expect(page.locator(".questions a")).to_have_count(4)
    expect(page.locator("#indicators details")).to_have_count(4)
    expect(page.locator("#insights h2")).to_have_text("India This Week")
    expect(page.locator(".routeShelf a")).to_have_count(4)
    for key in ("cpi", "wpi", "iip", "gdp"):
        expect(page.get_by_test_id(f"card-{key}")).to_have_attribute("href", f"/intelligence?indicator={key}")
        button = page.locator(".instrument").get_by_role("button", name=key.upper(), exact=True)
        button.tap()
        expect(button).to_have_attribute("aria-pressed", "true")
        expect(page.locator(".pulse-meaning")).to_be_visible()
        expect(page.locator(".chart-links a").first).to_have_attribute("href", f"/indicators/{key}")
        value = page.get_by_test_id(f"card-{key}").locator("strong").inner_text()
        expect(page.locator(".pulse-line strong")).to_have_text(value)
        page.locator(".curve svg").tap()
        expect(page.locator(".reading")).to_contain_text("Selected")
        page.locator(".reading button").tap()
        expect(page.locator(".reading")).not_to_contain_text("Selected")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    expect(page.locator(".discovery .choices button")).to_have_count(3)
    page.locator(".choices button").first.tap()
    expect(page.locator(".discovery [role=status] strong")).to_be_visible(timeout=20000)
    expect(page.locator(".discovery .choices button")).to_have_count(0)
    page.goto(origin + "/?chg=iip&chgm=level")
    expect(page.locator("#changes")).to_be_visible(timeout=20000)
    expect(page.locator("#compare")).to_be_visible()
    assert "/intelligence/history?" in page.url
    page.goto(origin + "/#buy")
    expect(page.locator("#buy-0")).to_be_visible(timeout=20000)
    assert "/scenarios#buy" in page.url


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 3140
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width, height in [(390, 844), (1440, 900)]:
            page = browser.new_page(viewport={"width": width, "height": height}, has_touch=True)
            page.on("pageerror", lambda error: errors.append(error))
            check(page, f"http://127.0.0.1:{port}")
            page.context.close()
            print(f"Passed at {width} px")
        browser.close()
    assert not errors, f"{len(errors)} page errors"
