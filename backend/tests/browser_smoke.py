"""Optional Chromium UI smoke (pip install playwright; install Chromium)."""
import os
from playwright.sync_api import sync_playwright, expect
ORIGIN=os.environ.get("KITCAGE_ORIGIN","http://localhost:5173")
PASSWORD="KitCageDemo2026!"
def main():
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None,headless=True,args=["--no-sandbox"])
        for username,links in [
            ("can",["Equipment","Reservations","Waitlist","Loans"]),
            ("deniz",["Equipment","Reservations","Waitlist","Loans","Damage follow-up"]),
            ("admin",["Equipment","Reservations","Waitlist","Loans","Damage follow-up","Categories","Locations","Users","Reports"])
        ]:
            page=browser.new_page(viewport={"width":1440,"height":900})
            errors=[]
            page.on("pageerror",lambda error: errors.append(str(error)))
            page.goto(ORIGIN)
            page.get_by_label("Username").fill(username)
            page.get_by_label("Password",exact=True).fill(PASSWORD)
            page.get_by_role("button",name="Sign in",exact=True).click()
            expect(page.get_by_role("heading",name="Welcome,",exact=False)).to_be_visible()
            for link in links:
                page.get_by_role("link",name=link,exact=True).click()
                heading={"Waitlist":"Waiting list","Damage follow-up":"Damage follow-up","Users":"User management"}.get(link,link)
                expect(page.locator("main h1")).to_have_text(heading)
                expect(page.get_by_text("Loading…",exact=True)).to_have_count(0)
                expect(page.get_by_role("alert")).to_have_count(0)
                if link=="Equipment":
                    expect(page.get_by_text("DRN-01",exact=True)).to_be_visible()
                    page.get_by_label("Search equipment").fill("DRN-01")
                    expect(page.get_by_text("DRN-01",exact=True)).to_be_visible()
                    expect(page.get_by_text("CAM-03",exact=True)).to_have_count(0)
                    if username=="can":
                        page.get_by_role("link",name="Reserve",exact=True).click()
                        expect(page.get_by_role("combobox",name="Equipment",exact=True)).not_to_have_value("")
                print(f"UI PASS {username}: {link}")
            if username=="admin" and os.environ.get("KITCAGE_CAPTURE"):
                expect(page.get_by_text("DRN-01",exact=True).first).to_be_visible()
                page.screenshot(path=os.environ["KITCAGE_CAPTURE"],full_page=True)
            page.get_by_role("button",name="Sign out").click()
            expect(page.get_by_role("heading",name="Welcome back")).to_be_visible()
            assert not errors,errors
            page.close()
        # Actual mutation workflow through UI, on the disposable database only.
        page=browser.new_page(viewport={"width":1440,"height":900})
        def login(name):
            page.goto(ORIGIN)
            page.get_by_label("Username").fill(name)
            page.get_by_label("Password",exact=True).fill(PASSWORD)
            page.get_by_role("button",name="Sign in",exact=True).click()
            expect(page.get_by_role("heading",name="Welcome,",exact=False)).to_be_visible()
        login("ece")
        page.get_by_role("link",name="Reservations",exact=True).click()
        page.get_by_role("combobox",name="Equipment",exact=True).select_option(label="TL-05 · Soldering Station")
        page.get_by_role("button",name="Request reservation").click()
        expect(page.get_by_text("Reservation requested. A keeper must confirm it.")).to_be_visible()
        page.get_by_role("button",name="Sign out").click()
        expect(page.get_by_role("heading",name="Welcome back")).to_be_visible()
        login("deniz")
        page.get_by_role("link",name="Reservations",exact=True).click()
        booking=page.get_by_role("row").filter(has_text="TL-05").filter(has_text="Ece Yildiz").filter(has_text="pending")
        booking.get_by_role("button",name="Confirm",exact=True).click()
        expect(page.get_by_text("Booking confirmed.")).to_be_visible()
        page.get_by_role("link",name="Loans",exact=True).click()
        page.get_by_label("Scan or type equipment code").fill("TL-05")
        page.get_by_role("button",name="Check out",exact=True).click()
        expect(page.get_by_text("Equipment checked out.")).to_be_visible()
        loan=page.get_by_role("row").filter(has_text="TL-05").filter(has_text="Ece Yildiz")
        loan.get_by_role("button",name="Check in",exact=True).click()
        page.get_by_role("combobox",name="Return condition").select_option("ok")
        page.get_by_role("button",name="Confirm return").click()
        expect(page.get_by_text("Equipment returned.")).to_be_visible()
        print("UI PASS member request -> keeper confirm -> code checkout -> return")
        page.close()
        page=browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
        page.goto(ORIGIN)
        page.get_by_label("Username").fill("can")
        page.get_by_label("Password",exact=True).fill(PASSWORD)
        page.get_by_role("button",name="Sign in",exact=True).click()
        expect(page.get_by_role("heading",name="Welcome,",exact=False)).to_be_visible()
        page.get_by_role("link",name="Equipment",exact=True).click()
        expect(page.get_by_text("DRN-01",exact=True)).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"),"Mobile viewport overflow"
        print("UI PASS mobile equipment")
        browser.close()
if __name__=="__main__":
    main()
