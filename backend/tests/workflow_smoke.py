#!/usr/bin/env python3
"""End-to-end API regression. Run only against a disposable seeded database."""
import concurrent.futures
import datetime as dt
import http.cookiejar
import json
import os
import urllib.error
import urllib.request
import uuid

ORIGIN = os.environ.get("KITCAGE_ORIGIN", "http://localhost:5173")
BASE = ORIGIN + "/api"
PASSWORD = "KitCageDemo2026!"
SUFFIX = uuid.uuid4().hex[:8]
checks = 0

class Session:
    def __init__(self):
        self.client = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def request(self, method, path, status, body=None, code=None):
        global checks
        headers = {"Origin": ORIGIN, "X-Kit-Cage-Request": "1", "Content-Type": "application/json"}
        req = urllib.request.Request(BASE + path, data=json.dumps(body).encode() if body is not None else None, headers=headers, method=method)
        try:
            with self.client.open(req, timeout=10) as response:
                actual, raw = response.status, response.read()
        except urllib.error.HTTPError as error:
            actual, raw = error.code, error.read()
        data = json.loads(raw) if raw else {}
        accepted = status if isinstance(status, tuple) else (status,)
        assert actual in accepted, (method, path, accepted, actual, data)
        if code:
            assert data.get("error") == code, data
        checks += 1
        print(f"PASS {method} {path}: {actual}", flush=True)
        return actual, data

    def login(self, user, password=PASSWORD):
        self.request("POST", "/auth/login", 200, {"username": user, "password": password})
        return self

    def get(self, path, status=200):
        return self.request("GET", path, status)[1]

    def post(self, path, body, status=201, code=None):
        return self.request("POST", path, status, body, code)[1]

    def patch(self, path, status=200, body=None, code=None):
        return self.request("PATCH", path, status, body, code)[1]

def fmt(delta):
    return (dt.datetime.now(dt.timezone.utc) + delta).isoformat(timespec="seconds")

def booking(item, start, end):
    return {"item_id": item, "start_at": fmt(start), "end_at": fmt(end)}

def main():
    a = Session().login("admin")
    k = Session().login("deniz")
    k2 = Session().login("deniz")
    m = Session().login("can")
    e = Session().login("ece")
    s = Session().login("selin")
    guest = Session()
    guest.get("/items", 401)
    # Seeded overdue drone is still held by Can; a later confirmed reservation must not be checked out.
    drone_booking=next(r for r in k.get("/reservations")["reservations"] if r["code"]=="DRN-01" and r["status"]=="confirmed")
    conflict=k.post("/loans/checkout",{"reservation_id":drone_booking["id"]},409,"ITEM_HAS_OPEN_LOAN")["conflict"]
    assert conflict["borrower"]=="Can Erdem" and conflict["out_at"] and conflict["due_at"]

    categories = a.get("/categories")["records"]
    locations = a.get("/locations")["records"]
    assert categories and locations
    c = a.post("/categories", {"name": "QA " + SUFFIX})["record"]
    loc = a.post("/locations", {"name": "QA " + SUFFIX})["record"]
    a.patch(f"/categories/{c['id']}", body={"name":"QA new "+SUFFIX})
    a.post("/categories", {"name":"QA new "+SUFFIX}, 409)
    payload={"code":"QA-"+SUFFIX,"name":"QA Camera","category_id":c["id"],"home_location_id":loc["id"]}
    m.post("/items",payload,403)
    k.post("/items",payload,403)
    a.post("/items",{**payload,"category_id":2147483647},400)
    item=a.post("/items",payload)["item"]["id"]
    a.post("/items",payload,409)
    a.patch(f"/items/{item}",body={"description":"Test description"})
    assert a.get("/items?search=QA-"+SUFFIX)["items"][0]["id"]==item
    a.request("DELETE",f"/categories/{c['id']}",409)
    a.request("DELETE",f"/locations/{loc['id']}",409)
    m.patch(f"/items/{item}/retire",403)
    a.get(f"/items/{item}/history")
    for _ in range(2):
        m.post("/reservations", {"item_id":item,"start_at":"2026-02-30T12:00:00Z","end_at":"2099-01-01T12:00:00Z"},400)
    window=booking(item,dt.timedelta(minutes=-3),dt.timedelta(hours=2))
    r1=m.post("/reservations",window)["reservation"]["id"]
    r2=e.post("/reservations",window)["reservation"]["id"]
    m.get(f"/reservations/{r2}",404)
    m.patch(f"/reservations/{r2}/cancel",404)
    m.patch(f"/reservations/{r1}/confirm",403)
    a.patch(f"/reservations/{r1}/confirm",403)
    # Independent keeper sessions compete for the same interval.
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        futures=[pool.submit(x.request,"PATCH",f"/reservations/{rid}/confirm",(200,409)) for x,rid in [(k,r1),(k2,r2)]]
        results=[f.result() for f in futures]
    assert sorted(r[0] for r in results)==[200,409],results
    win=r1 if results[0][0]==200 else r2
    lose=r2 if win==r1 else r1
    loser=e if win==r1 else m
    assert next(r[1] for r in results if r[0]==409).get("conflict")
    loser.patch(f"/reservations/{lose}/cancel")
    m.post("/reservations",window,409,"RESERVATION_CONFLICT")
    a.patch(f"/items/{item}/retire",409)
    # Wait list FIFO and hard maximum.
    w=[]
    for session in (m,e,s):
        w.append(session.post("/waitlist",window)["record"]["id"])
    newuser="qa_"+SUFFIX
    account=a.post("/users",{"username":newuser,"full_name":"QA Member","password":PASSWORD,"role":"member"})["user"]
    extra=Session().login(newuser)
    extra.post("/waitlist",window,409,"WAITLIST_FULL")
    k.patch(f"/waitlist/{w[1]}/promote",409,code="WAITLIST_NOT_FIRST")
    k.patch(f"/waitlist/{w[0]}/promote",409,code="RESERVATION_CONFLICT")
    assert [v["position"] for v in k.get("/waitlist")["records"] if v["item_id"]==item]==[1,2,3]
    # Checkout: keeper only, one loan for a reservation even under racing calls.
    m.post("/loans/checkout",{"reservation_id":win},403)
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        results=[f.result() for f in [pool.submit(x.request,"POST","/loans/checkout",(201,409),{"reservation_id":win}) for x in (k,k2)]]
    assert sorted(r[0] for r in results)==[201,409],results
    loan=next(r[1]["loan"] for r in results if r[0]==201)
    lid=loan["id"]
    assert a.get(f"/items/{item}")["item"]["current_holder"]
    assert m.get(f"/items/{item}")["item"]["current_holder"] is None
    loser.get(f"/loans/{lid}",404)
    k.patch(f"/loans/{lid}/checkin",400,body={})
    m.patch(f"/loans/{lid}/checkin",403,body={"return_condition":"ok"})
    k.patch(f"/loans/{lid}/checkin",body={"return_condition":"damaged","return_note":"QA inspection"})
    k.patch(f"/loans/{lid}/checkin",409,body={"return_condition":"ok"})
    assert k.get(f"/items/{item}")["item"]["maintenance"]
    # First waiting member can be promoted once booking/loan no longer conflicts.
    promoted=k.patch(f"/waitlist/{w[0]}/promote",201)["reservation"]["id"]
    k.post("/loans/checkout",{"reservation_id":promoted},409,"OPEN_FOLLOW_UP")
    record=next(f for f in k.get("/follow-ups")["records"] if f["loan_id"]==lid)
    a.patch(f"/follow-ups/{record['id']}/clear",403)
    k.patch(f"/follow-ups/{record['id']}/clear")
    assert not k.get(f"/items/{item}")["item"]["maintenance"]
    loan2=k.post("/loans/checkout",{"reservation_id":promoted})["loan"]["id"]
    k.patch(f"/loans/{loan2}/checkin",body={"return_condition":"ok"})
    for wid in w[1:]:
        k.request("DELETE",f"/waitlist/{wid}",204)
    a.patch(f"/items/{item}/retire")
    m.get(f"/items/{item}",404)
    assert len(a.get(f"/items/{item}/history")["history"])==2
    assert all("password_hash" not in u for u in a.get("/users")["users"])
    m.get("/users",403)
    a.patch(f"/users/{account['id']}",body={"active":False})
    extra.get("/auth/me",401)
    assert a.get("/reports/monthly")["total"]>=2
    k.get("/reports/monthly",403)
    a.get("/reports/currently-out")
    assert all("late_by_seconds" in row for row in k.get("/loans/overdue")["loans"])
    print(f"ALL WORKFLOW CHECKS PASSED: {checks} HTTP requests. Disposable DB retains QA loan history.")

if __name__=="__main__":
    main()
