"""Exercise the built starter at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import json
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.select_option("#month","2020-04")
                assert page.locator("#ledger details").count() == 6
                assert "From levels" in page.inner_text("#origin")
                page.fill("#asof","2026-05-31")
                page.wait_for_function("()=>document.getElementById('cut-note').textContent.includes('2026-05-31')")
                assert all(d<="2026-05-31" for d in page.locator("#ledger td:first-child").all_text_contents())
                page.click("#today")
                page.locator("#month").select_option("2026-06")
                assert "June 2026" in page.locator("#selection").inner_text()
                assert page.locator("#first").inner_text() == "+0.3%"
                page.locator("#sector").select_option("goods")
                assert "Goods-producing" in page.locator("#selection").inner_text()
                assert page.locator("#ledger a").count() >= 3
                with page.expect_download() as pending:
                    page.locator("#download").click()
                assert pending.value.suggested_filename == "gdp-2026-06-goods.csv"
                page.locator("#ranking button").first.click()
                page.select_option("#filter", "flip")
                page.locator('#ranking button[data-month="2026-01"]').click()
                assert "became a decline" in page.inner_text("#interpretation")
                assert page.locator("#trail-chart circle").count() == 6
                page.locator("#issues button").nth(1).click()
                assert "+0.4%" in page.inner_text("#issue")
                assert page.locator("#issue a").get_attribute("href") == page.locator("#ledger a").nth(1).get_attribute("href")
                page.click("#initial-issue")
                assert page.input_value("#asof")=="2026-03-31"
                assert page.locator("#ledger tr").count()==1
                assert page.locator("#tape-trace circle").count()==1
                assert page.is_disabled("#prev-issue")
                page.click("#next-issue")
                assert page.input_value("#asof")=="2026-04-30"
                assert page.inner_text("#latest")==page.text_content("#tape-rate")=="+0.4%"
                page.click("#next-issue")
                assert page.input_value("#asof")=="2026-05-29"
                assert page.inner_text("#difference")=="-0.3 pp"
                page.click("#prev-issue")
                assert page.inner_text("#latest")=="+0.4%"
                page.click("#today")
                page.select_option("#compare-year","2026")
                assert page.locator("#ranking button").count()>=2
                assert all(m.startswith('2026-') for m in page.locator('#ranking button').evaluate_all("rows=>rows.map(r=>r.dataset.month)"))
                assert "compareYear=2026" in page.get_attribute("#compare-share","href")
                page.select_option("#compare-year","")
                assert "compareYear" not in page.get_attribute("#compare-share","href")
                page.select_option("#filter", "returned")
                page.locator('#ranking button[data-month="2025-11"]').click()
                assert "came back" in page.inner_text("#interpretation")
                page.select_option("#region", "Nova Scotia")
                page.select_option("#pay-month", "2026-09")
                assert "Nova Scotia · Sep 2026" in page.inner_text("#pay-summary")
                assert page.locator("#pay-chart path").count() == 2
                page.goto(page.locator("#pay-share").get_attribute("href"))
                page.wait_for_selector("#pay-chart svg")
                assert page.input_value("#region") == "Nova Scotia"
                assert page.input_value("#pay-month") == "2026-09"
                page.select_option("#region","Whitehorse, Yukon")
                assert "Only CPI" in page.inner_text("#pay-note")
                assert page.locator("#pay-chart path").count() == 1
                page.locator("#watch-cards article").first.wait_for()
                assert page.locator("#watch-cards article").count() >= 25
                page.locator("#watch-search").fill("Nova Scotia")
                assert page.locator("#watch-cards article").count() == 2
                page.locator("#watch-cards button", has_text="View observations").first.click()
                assert page.locator("#watch-history tbody tr").count() >= 36
                with page.expect_download() as calendar:
                    page.locator("#watch-ics").click()
                assert calendar.value.suggested_filename.endswith(".ics")
                page.locator("summary", has_text="Add a public vector").click()
                info=[{"status":"SUCCESS","object":{"responseStatusCode":0,"productId":18100004,"vectorId":999999999,"SeriesTitleEn":"Additional test vector","memberUomCode":17}}]
                points=[{"status":"SUCCESS","object":{"responseStatusCode":0,"vectorId":999999999,"vectorDataPoint":[{"refPer":"2026-01-01","value":123,"releaseTime":"2026-02-01T08:30","scalarFactorCode":0,"decimals":1,"symbolCode":3,"statusCode":0,"securityLevelCode":0,"frequencyCode":6}]}}]
                page.route("**/getSeriesInfoFromVector",lambda route:route.fulfill(content_type="application/json",body=json.dumps(info)))
                page.route("**/getDataFromVectorsAndLatestNPeriods",lambda route:route.fulfill(content_type="application/json",body=json.dumps(points)))
                page.locator("#custom-vector").fill("v999999999")
                page.locator("#watch-custom").click()
                page.wait_for_function("document.getElementById('watch-status').textContent.includes('Saved v999999999')")
                page.reload()
                page.locator("#watch-search").fill("Additional test vector")
                page.locator("#watch-cards article").first.wait_for()
                assert "123" in page.locator("#watch-cards").inner_text()
                assert "revised" in page.locator("#watch-cards").inner_text()
                page.locator("summary", has_text="Backup and RSS options").click()
                with page.expect_download() as backup:
                    page.locator("#watch-export").click()
                assert backup.value.suggested_filename.endswith(".json")
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 390, "height": 844})
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.locator("#first-date").wait_for()
                assert page.locator("#month").bounding_box()["y"] < 844
                assert page.locator("#first-date").bounding_box()["y"] < 844
                assert page.locator("#latest-date").inner_text() == page.locator("#ledger tr").last.locator("td").first.inner_text()
                page.get_by_role("link", name="Find a CPI or earnings series").click()
                assert page.locator("#watch-search").evaluate("el => document.activeElement === el")
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                page.set_viewport_size({"width": 320, "height": 800})
                page.select_option("#region", "British Columbia")
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                assert page.locator("#pay-head").evaluate("n => n.closest('.scroll').scrollWidth <= n.closest('.scroll').clientWidth")
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/?vectorAt=41691513&period=2026-10&captured=2026-12-13T04%3A35%3A19Z#observed")
                page.wait_for_selector("#drawer")
                assert "Nova Scotia" in page.inner_text("#drawer-title")
                assert "+5.9%" in page.inner_text("#drawer-result")
                assert "id=CA-NS" in page.get_attribute("#drawer-back","href")
                assert "2026-10-01" in page.inner_text('#observed-body tr[aria-current]')
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
                page.select_option("#observed-series","41690973")
                assert page.is_hidden("#drawer") and "captured=" not in page.url
                assert not errors, errors
                browser.close()
            print("Browser checks passed: GDP selection, source links, export, ranking and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
