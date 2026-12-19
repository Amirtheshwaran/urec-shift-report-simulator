"""Exercise the static production build with no external network access."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

DIST = Path(__file__).resolve().parents[1] / "dist"
ROOT = "https://example.github.io/urec-shift-report-simulator/"


def serve_build(route):
    url = route.request.url
    if url.startswith(ROOT) and route.request.method == "GET":
        asset = (DIST / (url[len(ROOT):] or "index.html")).resolve()
        if DIST in asset.parents and asset.is_file():
            return route.fulfill(path=asset)
    route.abort()


def check_shift(page):
    page.click("#view-clues-btn")
    page.click("#write-report-btn")
    summary = page.locator("#shift-summary-textarea")
    assert summary.input_value() == ""
    assert page.locator("input[type=radio]:checked").count() == 0
    note = "Missing equipment. I notified the next supervisor for follow-up."
    summary.fill(note)
    page.click("#shift-report-form button[type=button]")
    page.click("#write-report-btn")
    assert summary.input_value() == note
    times = page.locator("input[type=time]")
    times.nth(0).fill("07:00")
    times.nth(1).fill("12:00")
    for label in ("Were you", "Did you check the AED", "Any accidents"):
        page.locator(f'input[name^="{label}"][value="No"]').check()
    page.click("#submit-report-btn")
    page.get_by_text("Scored in your browser").wait_for()


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        for width in (390, 1240):
            page = browser.new_page(viewport={"width": width, "height": 840})
            page.set_default_timeout(10000)
            posts = []
            page.on("request", lambda req: posts.append(req.url) if req.method == "POST" else None)
            page.route("**/*", serve_build)
            page.goto(ROOT)
            page.add_style_tag(content="* { animation: none !important; transition: none !important; scroll-behavior: auto !important; }")
            page.fill("#first-name-input", "Alex")
            page.fill("#last-name-input", "Sample")
            # Select all 12 fixtures in order across the two viewport sizes.
            for i in range(6):
                index = i + (6 if width == 1240 else 0)
                page.evaluate("i => { Math.random = () => (i + 0.5) / 12 }", index)
                page.click("#start-btn" if i == 0 else "#try-again-btn")
                check_shift(page)
                assert not posts, f"Unexpected POST from static demo: {posts}"
                print(f"Scenario {index + 1} passed at {width}px")
            page.close()
        browser.close()


if __name__ == "__main__":
    main()
