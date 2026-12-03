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
        with urllib.request.urlopen(r, timeout=15) as resp:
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

# ── agent programme ───────────────────────────────────────────────────────
s, d = req("POST", "/api/sync/decisions", {"id": lid, "action": "approve", "reason": ""}, token=atok)
ok("re-approve for agent flow", s == 200 and d.get("vs") == "verified")

s, d = req("GET", "/api/admin/settings", token=atok)
ok("settings defaults 30/10", s == 200 and d.get("platformCommissionPct") == 30 and d.get("agentCommissionPct") == 10, str(d)[:80])
s, d = req("GET", "/api/admin/settings", token=tok)
ok("settings admin-only", s == 403)
s, d = req("PUT", "/api/admin/settings", {"platformCommissionPct": 30, "agentCommissionPct": 10}, token=atok)
ok("settings update", s == 200 and d.get("agentCommissionPct") == 10)
s, d = req("PUT", "/api/admin/settings", {"platformCommissionPct": 10, "agentCommissionPct": 30}, token=atok)
ok("agent > platform rejected", s == 400)

s, d = req("POST", "/api/agents/activate", {}, token=tok)
code = d.get("profile", {}).get("code", "")
ok("agent activate", s in (200, 201) and code.startswith("LW-A-"), code)
s, d = req("GET", "/api/agents/me", token=tok)
ok("agent me", s == 200 and d["profile"]["code"] == code)
s, d = req("GET", "/api/auth/v1/user", token=tok)
myid = d.get("id", "")
s, d = req("GET", f"/api/rest/v1/profiles?id=eq.{myid}", token=tok)
prof = (d or [{}])[0] if isinstance(d, list) else {}
ok("profile badges agent", prof.get("is_agent") is True and prof.get("agent_code") == code
   and prof.get("agent_status") == "ACTIVE", str(prof.get("agent_code")))
s, d = req("GET", "/api/agents/catalog", token=tok)
ok("agent catalog lists live properties", s == 200 and len(d.get("items", [])) >= 5,
   str(len(d.get("items", []))))
cid = d["items"][0]["id"]
s, d = req("GET", "/api/listings/" + cid)
ok("public listing detail by id", s == 200 and (d.get("listing") or {}).get("id") == cid, "")
s, d = req("POST", "/api/agents/listings", body={"listingId": cid}, token=tok)
ok("promote from catalog", s in (200, 201), "")
s, d = req("GET", f"/api/agents/lookup?code={code}")
ok("agent lookup public", s == 200 and d.get("agent") and d["agent"]["code"] == code)

s, d = req("POST", "/api/agents/listings", {"listingId": lid}, token=tok)
ok("agent promotes listing", s == 201, str(d)[:60])
s, d = req("GET", "/api/agents/listings", token=tok)
ok("agent listings row", s == 200 and any(it["listingId"] == lid for it in d.get("items", [])))
s, d = req("POST", "/api/agents/track", {"code": code, "listingId": lid})
ok("agent click tracked", s == 200)

# record a paid booking through the referral link (adapter reportBooking)
Q = {"n": 3, "st": 300000, "cl": 10000, "gf": 15500, "sf": 0, "dep": 50000, "nr": 325500, "tot": 375500, "items": []}
rid = "LWR-" + "".join(random.choices(string.ascii_uppercase + string.digits, k=6))
body = {"id": rid, "listingSid": lid, "checkIn": "2026-12-10", "checkOut": "2026-12-13",
        "guests": 2, "q": Q, "agentCode": code, "payRef": "LWR-" + rid[4:]}
s, d = req("POST", "/api/bookings/record", body, token=tok)
sp = d.get("split", {})
ok("booking recorded", s == 200 and d.get("ok") is True and d.get("recorded") is True, str(sp)[:110])
# 30% of 325500 = 97650 gross platform; agent 10% = 32550; platform net 65100
ok("split 30/10 math", sp.get("base") == 325500 and sp.get("platformGross") == 97650
   and sp.get("agent") == 32550 and sp.get("platformNet") == 65100 and sp.get("attributed") is True, str(sp)[:110])
s, d = req("POST", "/api/bookings/record", body, token=tok)
ok("re-push idempotent", s == 200 and d.get("recorded") is False, str(d)[:80])

s, d = req("GET", "/api/agents/earnings", token=tok)
ok("agent earning credited", any(e.get("bookingCode") == rid and e.get("amountKobo") == 32550
                                 for e in d.get("items", [])), str(d)[:100])
ok("earnings stats", d.get("stats", {}).get("lifetimeKobo") == 32550, str(d.get("stats"))[:80])

# unknown agent code → booking records without attribution
rid2 = "LWR-" + "".join(random.choices(string.ascii_uppercase + string.digits, k=6))
s, d = req("POST", "/api/bookings/record",
           {"id": rid2, "listingSid": lid, "checkIn": "2026-12-14", "checkOut": "2026-12-15",
            "guests": 2, "q": {**Q, "n": 1, "st": 100000, "nr": 125500, "tot": 175500},
            "agentCode": "LW-A-ZZZZ"}, token=tok)
ok("bad code → no attribution", s == 200 and d.get("split", {}).get("attributed") is False
   and d["split"]["agent"] == 0, str(d.get("split"))[:80])

# admin agents list, payout, suspension
s, d = req("GET", "/api/admin/agents", token=atok)
ok("admin agents list", s == 200 and any(a["code"] == code for a in d.get("items", [])))
aid = [a for a in d["items"] if a["code"] == code][0]["id"]
s, d = req("POST", f"/api/admin/agents/{aid}/pay-all", token=atok)
ok("pay-all marked", s == 200 and d.get("marked", 0) >= 1, str(d)[:60])
s, d = req("GET", "/api/agents/earnings", token=tok)
ok("earning now PAID_OUT", any(e["bookingCode"] == rid and e["status"] == "PAID_OUT"
                               for e in d.get("items", [])))
s, d = req("POST", f"/api/admin/agents/{aid}/suspend", token=atok)
ok("agent suspended", s == 200 and d.get("status") == "SUSPENDED")
s, d = req("GET", f"/api/agents/lookup?code={code}")
ok("suspended lookup hidden", s == 200 and d.get("agent") is None)
rid3 = "LWR-" + "".join(random.choices(string.ascii_uppercase + string.digits, k=6))
s, d = req("POST", "/api/bookings/record",
           {"id": rid3, "listingSid": lid, "checkIn": "2026-12-16", "checkOut": "2026-12-17",
            "guests": 1, "q": {**Q, "n": 1, "st": 100000, "nr": 125500, "tot": 175500},
            "agentCode": code}, token=tok)
ok("suspended → no credit", s == 200 and d.get("split", {}).get("attributed") is False)
s, d = req("POST", f"/api/admin/agents/{aid}/activate", token=atok)
ok("agent reactivated", s == 200 and d.get("status") == "ACTIVE")

# auth gates
s, d = req("GET", "/api/sync/all")
ok("sync requires auth", s == 401)
print("done")
