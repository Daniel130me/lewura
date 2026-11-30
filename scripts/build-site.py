#!/usr/bin/env python3
"""Build the Lewura site from the uploaded prototype.

The prototype file is the single source of truth for the UI. This script
copies it byte-for-byte and applies a minimal, surgical set of source patches
that wire its persistence seams to the backend API:

  P01  point the client's Supabase-shaped auth adapter at our API
  P02  load the adapter (adapter.js) before the app script
  P03  loadBK  → merge server bookings/wishlist/listings after local load
  P04  saveBK  → debounce-push bookings to the sync store
  P05  wSave   → debounce-push wishlist ids
  P06  obSubmit → async (server-issued verification code)
  P07  onboarding step 1 → request the code from /api/auth/onboard/code
  P08  obFinish → create the real account + session on the server
  P09  wzCreate → sync the staged listing (photos + utility bill upload)
  P10  lfSubmit → sync the classic-form listing
  P11  resub    → server resubmit
  P12  admApply → server review decision
  P13  block add → server blocked ranges
  P14  block remove → server blocked ranges
  P15  bankSave → persist bank details
  P16  provSubmit → record provider application
  P17  demand capture → record demand request
  P18  boot → LWboot() (cookie-session restore + pullAll)
  P19  im() → allow absolute/relative image URLs (R2 file URLs)
  P20  logout/obLogout → clear BOTH session stores (local + server)

Every patch asserts its anchor occurs exactly once; a failed assertion aborts
the build instead of silently producing a broken site.
"""

import sys

SRC = "/home/z/my-project/upload/lewura.html"
OUT = "/home/z/my-project/frontend/public/index.html"

PATCHES = [
    # P01 — auth adapter endpoint + public key
    ("const AUTH={url:'',key:'',redirect:''};",
     "const AUTH={url:'/api',key:'lewura-public',redirect:''};"),

    # P03 — loadBK: pull server data after the local read
    ("catch(e){BK=[];bkErr=1}}",
     "catch(e){BK=[];bkErr=1}if(window.LWsync)try{LWsync.pullAll()}catch(e){}}"),

    # P04 — saveBK: push bookings
    ("const saveBK=()=>{try{localStorage.setItem(bkKey(),JSON.stringify(BK))}catch(e){}}",
     "const saveBK=()=>{try{localStorage.setItem(bkKey(),JSON.stringify(BK))}catch(e){}"
     "if(window.LWsync)try{LWsync.pushBookings()}catch(e){}}"),

    # P05 — wSave: push wishlist
    ("const wSave=()=>{try{localStorage.setItem('lw_wish',JSON.stringify([...W]))}catch(e){}}",
     "const wSave=()=>{try{localStorage.setItem('lw_wish',JSON.stringify([...W]))}catch(e){}"
     "if(window.LWsync)try{LWsync.pushWish([...W])}catch(e){}}"),

    # P06 — obSubmit becomes async
    ("function obSubmit(){obClr();",
     "async function obSubmit(){obClr();"),

    # P07 — step 1: code comes from the server (falls back to local, offline-safe)
    ("if(bad)return;OB.exp=String(Math.floor(1000+Math.random()*9000));OB.step=2;obPage(obView());"
     "toast('Verification code sent (simulated)');return}",
     "if(bad)return;let _c=null;try{const _r=await fetch('/api/auth/onboard/code',{method:'POST',"
     "headers:{'content-type':'application/json'},body:JSON.stringify({email:e})});"
     "const _d=await _r.json();if(_r.ok&&_d&&_d.code)_c=String(_d.code);"
     "else if(_r.status==409){obErr('An account with this email already exists. Login instead.');return}}"
     "catch(_){}OB.exp=_c||String(Math.floor(1000+Math.random()*9000));OB.step=2;obPage(obView());"
     "toast('Verification code sent (simulated)');return}"),

    # P08 — obFinish: create the real account + session
    ("function obFinish(skipped){const u={email:OB.email,pw:OB.pw};if(!skipped){u.name=OB.name;u.phone=OB.phone;"
     "u.dob=OB.dob;u.nin=OB.nin;u.country=OB.country}obRegister(u);obSetSess({email:OB.email,name:u.name||''});"
     "renderAcct();greetInject();toast(skipped?'Account created.':'Account created — welcome to Lewura!');location.hash='#'}",
     "async function obFinish(skipped){const u={email:OB.email,pw:OB.pw};if(!skipped){u.name=OB.name;u.phone=OB.phone;"
     "u.dob=OB.dob;u.nin=OB.nin;u.country=OB.country}obRegister(u);obSetSess({email:OB.email,name:u.name||''});"
     "try{const _r=await fetch('/api/auth/onboard/complete',{method:'POST',"
     "headers:{'content-type':'application/json'},credentials:'include',"
     "body:JSON.stringify({email:OB.email,code:OB.exp,password:OB.pw,name:u.name||'',phone:u.phone||'',"
     "dob:u.dob||'',country:u.country||'',nin:(u.nin||'').replace(/\\s/g,''),skipped:!!skipped})});"
     "const _d=await _r.json();if(_r.ok&&_d&&_d.access_token&&window.LWAPI)LWAPI.setSess(_d)}catch(_){}"
     "renderAcct();greetInject();toast(skipped?'Account created.':'Account created — welcome to Lewura!');location.hash='#'}"),

    # P09 — wzCreate: sync staged listing (WZ photos/bill still in scope here)
    ("AUD.unshift({at:Date.now(),actor:'host',action:'submitted',from:'draft',to:'pending',reason:'',listing:i,title:S[i][0]});audSave();",
     "AUD.unshift({at:Date.now(),actor:'host',action:'submitted',from:'draft',to:'pending',reason:'',listing:i,title:S[i][0]});audSave();"
     "try{if(window.LWsync)LWsync.newListing(i,WZ.photos.slice(),WZ.data.billImg||'',WZ.data.billName||'')}catch(_){}"),

    # P10 — lfSubmit: sync classic-form listing (no binary media, names only)
    ("listing:i,title:t});audSave();",
     "listing:i,title:t});audSave();try{if(window.LWsync)LWsync.newListing(i,[],'','')}catch(_){}"),

    # P11 — resub: server resubmit
    ("persist(i);toast('Resubmitted for review.');rr()}",
     "persist(i);try{if(window.LWsync)LWsync.resubmit(i)}catch(_){};toast('Resubmitted for review.');rr()}"),

    # P12 — admApply: server decision
    ("persist(i);renderRows();stays();$('#ov').classList.remove('on');",
     "persist(i);try{if(window.LWsync)LWsync.decision(i,a,reason)}catch(_){}"
     "renderRows();stays();$('#ov').classList.remove('on');"),

    # P13 — blocks: add range
    ("lx(i).blocks=(lx(i).blocks||[]).concat([[a,b]]);persist(i);toast('Dates blocked.');rr();return 1}",
     "lx(i).blocks=(lx(i).blocks||[]).concat([[a,b]]);persist(i);"
     "try{if(window.LWsync)LWsync.blocks(i)}catch(_){};toast('Dates blocked.');rr();return 1}"),

    # P14 — blocks: remove range
    ("lx(i).blocks=lx(i).blocks.filter((y,j)=>j!=k);persist(i);rr()}return 1}",
     "lx(i).blocks=lx(i).blocks.filter((y,j)=>j!=k);persist(i);"
     "try{if(window.LWsync)LWsync.blocks(i)}catch(_){};rr()}return 1}"),

    # P15 — bankSave: persist bank details
    ("all[ownerKey()]={bank:b,last4:n.slice(-4),name:a};try{localStorage.setItem('lw_bank',JSON.stringify(all))}catch(e){}",
     "all[ownerKey()]={bank:b,last4:n.slice(-4),name:a};try{localStorage.setItem('lw_bank',JSON.stringify(all))}catch(e){}"
     "if(window.LWsync)try{LWsync.pushBank(all[ownerKey()])}catch(e){}"),

    # P16 — provSubmit: record provider application
    ("cur.tier1=!need;all[k]=cur;try{localStorage.setItem(PVK,JSON.stringify(all))}catch(e){}",
     "cur.tier1=!need;all[k]=cur;try{localStorage.setItem(PVK,JSON.stringify(all))}catch(e){}"
     "if(window.LWsync)try{LWsync.pushProv(cur)}catch(e){}"),

    # P17 — demand capture
    ("localStorage.setItem('lw_demand',JSON.stringify(l))}catch(_){}",
     "localStorage.setItem('lw_demand',JSON.stringify(l))}catch(_){}"
     "if(window.LWsync)try{LWsync.pushDemand(rec)}catch(e){}"),

    # P18 — boot hook
    ("renderAcct();\nR();stays();rv();route();",
     "renderAcct();\nR();stays();rv();route();\nif(window.LWboot)try{LWboot()}catch(e){}"),

    # P19 — im(): passthrough for absolute/relative media URLs (R2 file URLs)
    ("const im=(u,w=640)=>u?String(u).startsWith('data:')?"
     "`<img src=\"${u}\" alt=\"\" loading=\"lazy\" onerror=\"this.remove()\">`:"
     "`<img src=\"https://images.unsplash.com/photo-${u}?auto=format&fit=crop&w=${w}&q=70\" alt=\"\" loading=\"lazy\" onerror=\"this.remove()\">`:'';",
     "const im=(u,w=640)=>u?String(u).startsWith('data:')?"
     "`<img src=\"${u}\" alt=\"\" loading=\"lazy\" onerror=\"this.remove()\">`:"
     "/^(https?:)?\\/\\//.test(String(u))||String(u).startsWith('/')?"
     "`<img src=\"${u}\" alt=\"\" loading=\"lazy\" onerror=\"this.remove()\">`:"
     "`<img src=\"https://images.unsplash.com/photo-${u}?auto=format&fit=crop&w=${w}&q=70\" alt=\"\" loading=\"lazy\" onerror=\"this.remove()\">`:'';"),

    # P20a — logout clears the onboarding session too (dual-store fix)
    ("async function logout(){const t=AS.sess&&AS.sess.access_token;clearSess();",
     "async function logout(){const t=AS.sess&&AS.sess.access_token;clearSess();try{obSetSess(null)}catch(e){}"),

    # P20b — obLogout clears the server session too
    ("function obLogout(){obSetSess(null);renderAcct();",
     "function obLogout(){obSetSess(null);try{clearSess()}catch(e){}renderAcct();"),
]


def main() -> int:
    src = open(SRC, encoding="utf-8").read()

    for i, (old, new) in enumerate(PATCHES, 1):
        n = src.count(old)
        if n != 1:
            print(f"ANCHOR FAIL P{i:02d}: found {n} occurrences of:\n  {old[:110]}...")
            return 1
        src = src.replace(old, new)

    # P02 — inject the adapter right before the app script
    marker = '<script>'
    pos = src.rindex(marker)
    src = src[:pos] + '<script src="/adapter.js"></script>' + src[pos:]

    open(OUT, "w", encoding="utf-8").write(src)
    print(f"built {OUT} ({len(src)} bytes, {len(PATCHES)} patches + adapter inject)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
