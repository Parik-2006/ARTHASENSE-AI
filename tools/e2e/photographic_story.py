"""Browser regression for the November 2026 economic history snapshot."""

import sys

from playwright.sync_api import sync_playwright

url = f"http://127.0.0.1:{int(sys.argv[1]) if len(sys.argv) > 1 else 3144}"


def run(w):
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        context = b.new_context(viewport=dict(width=w, height=844), has_touch=True, reduced_motion="reduce")
        p = context.new_page()
        p.set_default_timeout(14000)
        events = []
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)[:170]))
        p.on("request", lambda r: events.append(r.url + (r.post_data or "")))

        def click(loc):
            loc.tap() if w < 600 else loc.click()

        def tab(k):
            click(p.locator('.econTabs a[href$="' + k + '"]'))
            p.locator('[data-topic="' + k + '"]').wait_for()
            p.wait_for_timeout(350)

        def goto(k):
            p.goto(url + "/intelligence?indicator=" + k, timeout=60000)
            p.locator(".chapter").first.wait_for()
            p.wait_for_timeout(550)

        goto("cpi")
        c = p.locator(".chapter")
        first = c.first
        second = c.nth(1)
        third = c.last
        for i in range(6):
            click(first.locator(".photoChoices button").nth(i))
            assert first.locator("button[aria-pressed=true]").count() == 1
        assert "fruit" in first.locator(".explain").first.inner_text()
        assert len(set(first.locator(".twins img").evaluate_all("els=>els.map(i=>i.currentSrc)"))) == 1
        assert (
            "5,304.03" in first.inner_text()
            and "4,713.39" in third.inner_text()
            and "6.08%" in second.inner_text()
        )

        first.locator("input").fill("876543.22")
        assert third.locator("input").input_value() == "₹8,76,543.22"
        first.locator("input").fill("-1")
        assert first.locator("[role=alert]").count()
        first.locator("input").fill("1000")
        assert second.get_by_text("1Y", exact=True).count() == 0
        click(second.get_by_text("1M", exact=True))
        assert "1,003.36" in first.inner_text()
        click(second.get_by_text("All", exact=True))
        assert "1,060.81" in first.inner_text()

        assert second.locator("select").first.input_value() == "2025-12-01"
        assert second.locator("select").last.input_value() == "2026-11-01"
        click(third.locator("summary").first)
        click(third.locator("summary").last)
        assert "104.1" in third.inner_text() and "110.43" in third.inner_text()
        tab("wpi")
        sources = set()
        for product in range(4):
            click(first.locator(".pick").first.locator("button").nth(product))
            assert first.locator("progress").get_attribute("value") == "1"
            for i in range(6):
                click(first.locator(".stageButtons button").nth(i))
                assert int(first.locator("progress").get_attribute("value")) == i + 1
                photo = first.locator(".journeyPhoto img")
                photo.scroll_into_view_if_needed()
                photo.evaluate("img=>img.decode()")
                assert f"/trade/{6 * product + i}-" in photo.evaluate("img=>img.currentSrc")
                assert photo.get_attribute("alt")
                sources.add(first.locator("details a").first.get_attribute("href"))
        assert len(sources) == 24

        for i in range(4):
            click(second.locator(".photoChoices button").nth(i))
            mode = second.locator(".costMode:visible")
            assert not mode.locator("img").count()
            assert second.locator(".photoChoices img").count() == 4
            start, end = [(113.6, 113.3), (108.8, 108.2), (124.4, 123.7), (111.6, 112.9)][i]
            assert f"{500 * end / start:.2f}" in mode.inner_text()

            click(second.get_by_text("What-if cost simulator", exact=True))
            assert "₹100" in mode.locator("dl").inner_text()
            slider = mode.locator("input").first
            slider.focus()
            p.keyboard.press("ArrowRight")
            assert "₹101" in mode.locator("dl").inner_text()
            for j, total in enumerate([110, 90, 95]):
                click(mode.locator(".pick button").nth(j))
                assert "₹" + str(total) in mode.locator("dl").inner_text()

            click(mode.get_by_text("Reset costs", exact=True))
            assert "₹100" in mode.locator("dl").inner_text()
            click(second.get_by_text("Actual WPI comparison", exact=True))
        click(mode.get_by_label("Custom dates"))
        mode.locator("select").first.select_option("2021-11-01")
        assert "General WPI" in mode.inner_text()
        assert not mode.locator("select").first.locator('option[value="2026-11-01"]').count()
        assert (
            min(mode.locator("select").last.locator("option").evaluate_all("opts=>opts.map(o=>o.value)"))
            > "2021-11-01"
        )
        third.locator("select").select_option("2025-09-01")
        for text in ["998.02", "1,014.08", "1.61 percentage points"]:
            assert text in third.inner_text()

        click(third.get_by_text("Why can these prices move differently?", exact=False))
        assert third.locator(".reasons p:visible").count() == 4
        tab("gdp")
        for i in range(8):
            tile = first.locator(".sectorTiles button").nth(i)
            click(tile)
            assert tile.get_attribute("aria-pressed") == "true"
        second.locator(".pair select").first.select_option("2024-07-01")
        assert "16.68%" in second.inner_text()
        bars = second.locator(".thinBar span").evaluate_all(
            "els=>els.map(e=>e.getBoundingClientRect().width)"
        )
        assert abs(bars[0] / bars[1] - 6975107 / 8138585) < 0.001
        launch = second.locator(".outputMode button").last
        click(launch)
        p.keyboard.press("Escape")
        assert launch.evaluate("e=>e===document.activeElement")
        click(launch)
        card = p.locator(".miniGuide")
        for i, heading in enumerate(["Real GDP", "Choose a period", "Compare"]):
            assert heading in card.inner_text()
            if i == 1:
                click(card.get_by_text("Previous", exact=True))
                assert "Real GDP" in card.inner_text()
                click(card.get_by_text("Next", exact=True))
            click(card.get_by_text("Replay" if i == 2 else "Next", exact=True))
        assert "Real GDP" in card.inner_text()
        click(card.get_by_text("Close", exact=True))
        assert not card.is_visible()
        click(second.get_by_text("Financial years", exact=True))
        assert second.locator(".thinBar").count() == 2

        click(second.get_by_text("Quarterly", exact=True))
        assert second.locator(".pair select").first.input_value() == "2024-07-01"
        assert third.locator(".shares button").count() == 8
        third.locator("select").select_option(index=0)
        assert third.locator(".shares button").count() == 8

        p.go_back()
        p.locator("[data-topic=wpi]").wait_for()
        p.go_forward()
        p.locator("[data-topic=gdp]").wait_for()
        p.reload()
        p.locator("[data-topic=gdp]").wait_for()
        assert not any("876543.22" in u for u in events)
        assert "876543.22" not in p.evaluate("JSON.stringify([localStorage,sessionStorage])")

        assert not errors

        context.close()
        p = b.new_page()
        failed = []
        p.on("requestfailed", lambda r: failed.append(r.url))
        p.route("**/images/economic-story/**", lambda route: route.abort())
        goto("cpi")
        assert "5,304.03" in p.locator(".chapter").first.locator(".twins").inner_text()

        p.locator(".chapter").first.locator(".twins").scroll_into_view_if_needed()
        p.wait_for_timeout(500)
        assert any("/images/economic-story/" in u for u in failed)
        assert "5,304.03" in p.locator(".chapter").first.locator(".twins").inner_text()
        b.close()


if __name__ == "__main__":
    for w in [390, 1440]:
        run(w)
