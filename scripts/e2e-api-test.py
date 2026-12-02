#!/usr/bin/env python3
"""End-to-end test of the Lewura backend through the :3000 proxy —
mirrors exactly what the adapter does in the browser."""
import json, time, urllib.request, base64, random, string

BASE = "http://localhost:3000"

def req(method, path, body=None, token=None, raw=False):
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(BASE + path, data=data, method=method)
    r.add_header("content-type", "application/json")
    if token: r.add_header("authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(r) as resp:
            b = resp.read()
            return resp.status, (b if raw else (json.loads(b) if b else {}))
    except urllib.error.HTTPError as e:
        b = e.read()
        try: return e.code, json.loads(b)
        except Exception: return e.code, b[:200]

ok = lambda name, cond, extra="": print(f"{'PASS' if cond else 'FAIL'}  {name}  {extra}")

# 1-letter 1x1 PNG
PNG = base64.b64encode(base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
)).decode()
photo = "data:image/png;base64," + PNG

email = "e2e-" + "".join(random.choices(string.ascii_lowercase + string.digits, k=8)) + "@lewura.test"

# onboarding journey
s, d = req("POST", "/api/auth/onboard/code", {"email": email})
ok("onboard code issued", s == 200 and len(str(d.get("code", ""))) == 4, str(d)[:60])
code = str(d.get("code"))
s, d = req("POST", "/api/auth/onboard/complete", {
    "email": email, "code": code, "password": "E2ePassword123!",
    "name": "E2E Tester", "phone": "+2348020000001", "dob": "1995-05-10",
    "country": "+234", "nin": "12345678901", "skipped": False})
ok("onboard complete → session", s == 200 and "access_token" in d, str(d)[:60])
tok = d["access_token"]
ok("session user role/confirmed", d["user"]["app_metadata"]["role"] == "user"
   and d["user"]["email_confirmed_at"] is not None)

# password grant login
s, d = req("POST", "/api/auth/v1/token?grant_type=password",
           {"email": email, "password": "E2ePassword123!"})
ok("password grant", s == 200 and "access_token" in d)
tok = d["access_token"]
rt = d["refresh_token"]
s, d = req("POST", "/api/auth/v1/token?grant_type=refresh_token", {"refresh_token": rt})
ok("refresh grant", s == 200 and "access_token" in d)
tok = d["access_token"]

# profiles (PostgREST shape)
s, d = req("GET", f"/api/rest/v1/profiles?id=eq.{d['user']['id']}", token=tok)
ok("profiles read", s == 200 and isinstance(d, list) and d and d[0]["full_name"] == "E2E Tester")

# wrong password path
s, d = req("POST", "/api/auth/v1/token?grant_type=password",
           {"email": email, "password": "wrongwrong1"})
ok("bad password rejected", s == 400 and d.get("error_code") == "invalid_credentials")

# sync: create a listing with a photo
sl = ["E2E Test Flat", "Lekki", 2, 1, 4, 55000, 0, 0, 120, ""]
x = {
    "type": "Apartment", "beds": 2, "amen": ["Wi-Fi", "AC"], "pol": "flex",
    "rules": ["Check-in from 2:00 pm", "No pets", "No parties or events"],
    "desc": "A comfortable test apartment in Lekki with everything a guest needs for a short stay.",
    "addr": "1 Test Street, Lekki", "vs": "pending",
    "host": {"name": "E2E Tester", "verified": False},
    "checks": {"auth": 0, "walk": 0, "loc": 0}, "evid": [{"name": "bill.pdf"}],
    "media": {"n": 1, "ok": False, "names": ["p1.png"]}, "owner": "e2e", "hist": [],
    "blocks": [["2026-12-01", "2026-12-03"]],
    "extras": {"lock": True, "caution": 20000, "wk": {"on": False, "amt": 0},
               "comm": {"on": False, "amt": 0}, "disc": {"k": "new"},
               "utility": {"type": "NEPA/EKDC Bill"},
               "safety": {"cam": False, "weap": False, "noise": True}},
}
s, d = req("POST", "/api/sync/listings",
           {"s": sl, "x": x, "photos": [photo, photo], "billImg": "", "billName": "bill.pdf"},
           token=tok)
ok("listing created", s == 200 and d.get("id") and d.get("vs") == "pending", str(d)[:90])
lid = d["id"]; photo_url = (d.get("photos") or [""])[0]
ok("photo stored + /api/files url", photo_url.startswith("/api/files/"), photo_url[:50])

s, d = req("GET", "/api/sync/all", token=tok)
match = [r for r in d.get("listings", []) if r["id"] == lid]
ok("sync/all returns listing", len(match) == 1 and match[0]["proto"]["x"]["addr"] == "1 Test Street, Lekki")
ok("photos in sync/all", bool(match) and len(match[0]["photos"]) == 2 and match[0]["photos"][0] == photo_url)

# photo serving (public kind → redirect)
try:
    r = urllib.request.Request(BASE + photo_url)
    with urllib.request.urlopen(r) as resp:
        ok("photo redirect", resp.status == 200 and "r2" in resp.geturl() or resp.status in (200, 302), resp.geturl()[:60])
except urllib.error.HTTPError as e:
    ok("photo redirect", e.code in (302, 307), f"status {e.code}")

# bookings round-trip
bkid = "LWR-" + "".join(random.choices(string.ascii_uppercase + string.digits, k=6))
bk = [{"id": bkid, "created": time.time() * 1000, "stay": 0, "ci": "2026-12-10", "co": "2026-12-12",
       "g": 2, "st": "conf", "q": {"tot": 100000}, "svcs": [], "pay": {"state": "success"}, "reports": []}]
s, d = req("PUT", "/api/sync/bookings", {"bookings": bk}, token=tok)
ok("bookings push", s == 200 and d.get("saved") == 1, bkid)
s, d = req("GET", "/api/sync/bookings", token=tok)
ok("bookings pull", s == 200 and any(b.get("id") == bkid for b in d.get("bookings", [])))

# wishlist + bank
s, d = req("PUT", "/api/sync/wishlist", {"ids": [0, 2, 5]}, token=tok)
ok("wishlist push", s == 200)
s, d = req("GET", "/api/sync/wishlist", token=tok)
ok("wishlist pull", [it.get("i") for it in d.get("items", [])] == [0, 2, 5])
s, d = req("PUT", "/api/sync/bank", {"bank": {"bank": "GTBank", "last4": "4321", "name": "E2E Tester"}}, token=tok)
ok("bank save", s == 200)
s, d = req("GET", "/api/sync/bank", token=tok)
ok("bank read", d.get("bank", {}).get("last4") == "4321")

# provider app + demand (public)
s, d = req("POST", "/api/sync/provider-app", {"types": ["host"], "business": "", "contact": email, "tier1": True})
ok("provider app", s == 200 and d.get("ref", "").startswith("LWP-"))
s, d = req("POST", "/api/sync/demand", {"kind": "stay", "contact": email})
ok("demand capture", s == 200)

# admin: login as admin, approve the listing
s, d = req("POST", "/api/auth/v1/token?grant_type=password",
           {"email": "demo.admin@lewura.test", "password": "LewuraDemo123!"})
atok = d["access_token"]
ok("admin login", s == 200 and d["user"]["app_metadata"]["role"] == "admin")
s, d = req("POST", "/api/sync/decisions", {"id": lid, "action": "approve", "reason": ""}, token=atok)
ok("admin approve", s == 200 and d.get("vs") == "verified", str(d)[:60])
ok("approve checks applied", d["x"]["vs"] == "verified" and d["x"]["host"]["verified"] is True
   and d["x"]["media"]["ok"] is True)

# non-admin cannot decide
s, d = req("POST", "/api/sync/decisions", {"id": lid, "action": "reject", "reason": "nope test"}, token=tok)
ok("non-admin blocked", s == 403)

# owner resubmit flow after a reject
s, d = req("POST", "/api/sync/decisions", {"id": lid, "action": "reject", "reason": "needs better photos"}, token=atok)
s, d = req("POST", f"/api/sync/listings/{lid}/resubmit", token=tok)
ok("owner resubmit", s == 200 and d.get("vs") == "pending" and d["x"]["hist"][-1]["action"] == "resubmitted")

# blocks update
s, d = req("PUT", f"/api/sync/listings/{lid}/blocks", {"ranges": [["2026-12-20", "2026-12-22"]]}, token=tok)
ok("blocks update", s == 200 and d.get("saved") == 1)

# auth gates
s, d = req("GET", "/api/sync/all")
ok("sync requires auth", s == 401)
print("done")
