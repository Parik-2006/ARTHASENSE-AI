import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

P = Path(sys.argv[1])
P.mkdir(exist_ok=True, parents=True)
url = "http://127.0.0.1:3144/indicators/"
out = {}
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for w in [1440, 390]:
        p = b.new_page(viewport=dict(width=w, height=900), has_touch=w < 500)
        p.set_default_timeout(14000)
        errors = []
        p.on("pageerror", lambda x, errors=errors: errors.append(str(x)[:150]))
        for k in ["cpi", "gdp", "wpi", "iip"]:
            try:
                p.goto(url + k, timeout=65000)
                sections = p.locator(".labScene")
                sections.first.wait_for()
                p.wait_for_timeout(1200)
                p.evaluate(
                    "async()=>{await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))}"
                )
                print(w, k, sections.count(), sections.first.inner_text()[:120], flush=True)
                assert sections.count() == 3
                report = out[k + str(w)] = {}
                report["height"] = sections.evaluate_all("es=>es.map(e=>e.offsetHeight)")
                report["fcp"] = p.evaluate(
                    "performance.getEntriesByName('first-contentful-paint')[0]?.startTime"
                )
                report["broken"] = p.evaluate(
                    "Array.from(document.querySelectorAll('.landscape img'))"
                    ".filter(i=>!i.naturalWidth).map(i=>i.currentSrc)"
                )
                report["overflow"] = p.evaluate("document.documentElement.scrollWidth-innerWidth")
                p.screenshot(path=P / f"{k}{w}.png", full_page=True)
                hero, two, three = sections.all()
                selected = hero.locator(".labLead").inner_text()
                hero.locator("input[type=range]").first.press("ArrowLeft")
                assert selected != hero.locator(".labLead").inner_text()
                hero.get_by_text("Level", exact=True).first.click()
                hero.get_by_text("Expand chart", exact=False).first.click()
                p.locator("dialog[open]").first.wait_for()
                p.keyboard.press("Escape")
                for name in ["CSV", "Save SVG"]:
                    with p.expect_download() as event:
                        hero.get_by_text(name, exact=True).first.click()
                    assert event.value.path().stat().st_size > 120
                tiles = two.locator(".labTiles button")
                initial = two.locator(".labResult").inner_text()
                if w == 390:
                    tiles.nth(1).tap()
                else:
                    tiles.nth(1).hover()
                p.wait_for_timeout(420)
                assert initial != two.locator(".labResult").inner_text()
                two.get_by_label("Rank by").select_option(index=1)
                two.get_by_label("Observation period").select_option(index=1)
                if k == "cpi":
                    two.get_by_label("Rank by").select_option(value="2")
                    assert "Estimated contribution" in two.locator(".labResult").inner_text()
                    report["map"] = three.locator("path").count()
                    assert report["map"] == 36
                    three.get_by_text("Rural", exact=True).click()
                    three.get_by_label("Compare with").select_option(label="Kerala")
                    three.get_by_label("State", exact=True).select_option(label="Tamil Nadu")
                if k == "gdp":
                    hero.get_by_text("Nominal", exact=True).click()
                    hero.get_by_text("Financial years", exact=True).click()
                    assert "FY " in hero.inner_text()
                    for btn in three.locator(".equation button").all():
                        btn.click()
                    three.locator("summary").first.click()
                    assert "Unallocated" in three.inner_text()
                if k == "wpi":
                    three.get_by_text("All", exact=True).click()
                    report["months"] = three.locator(".timeline button").count()
                    three.locator(".timeline button").first.click()
                    two.get_by_label("Group", exact=True).select_option(index=1)
                if k == "iip":
                    two.get_by_label("Group", exact=True).select_option(label="Manufacturing")
                    assert three.locator(".labTiles button").count() == 6
                    for el in three.locator(".labTiles button").all():
                        el.click()
                report["errors"] = errors[:]
                assert report["overflow"] == 0 and not report["broken"] and not errors
                report["ok"] = True
            except Exception:
                print("Browser errors", errors, flush=True)
                raise
            (P / "checks.json").write_text(json.dumps(out, indent=2))
        p.context.close()
    b.close()
