#!/usr/bin/env python3
"""Client patch 2: escrow UI (settle/conf/trip/release), weekend-percentage
wizard + client pricing, stay-page own-link chip; backend detail endpoint."""
P = '/home/z/my-project/frontend/public/index.html'
s = open(P).read()
cnt = lambda a: s.count(a)

# ── 1. settle(): mark escrow on successful payment ────────────────────────────
old = "function settle(b,o){b.pay.state=o=='ok'?'success':o=='pending'?'pending':'failed';if(o=='ok'){applyPaid(b);"
assert cnt(old) == 1
s = s.replace(old, "function settle(b,o){b.pay.state=o=='ok'?'success':o=='pending'?'pending':'failed';if(o=='ok'){b.escrow='HELD';applyPaid(b);", 1)

# ── 2. confirmation page: escrow card + release button ───────────────────────
old = "</div><div class='bx2'><div class='kv'><span>Reference</span><b>${b.id}</b>"
assert cnt(old) == 1
s = s.replace(old, "</div>${b.escrow=='HELD'?escHoldCard(b,'confirmation'):''}<div class='bx2'><div class='kv'><span>Reference</span><b>${b.id}</b>", 1)

# ── 3. trip list rows: release button for escrow-held bookings ───────────────
old = "</div>${chip(SS,b.st)}</div>${u?`<button class='btn' data-go='#/trip/${b.id}'>View details</button>`"
assert cnt(old) == 1
s = s.replace(old, "</div>${chip(SS,b.st)}${b.escrow=='HELD'?` <span class='chip cwt'>Escrow held</span>`:b.escrow=='RELEASED'?` <span class='chip cok'>Released</span>`:''}</div>${b.escrow=='HELD'?`<button class='btn ghost sm2' data-escrel='${b.id}'>Approve &amp; release payment</button>`:''}${u?`<button class='btn' data-go='#/trip/${b.id}'>View details</button>`", 1)

# ── 4. helpers: escCard + release call (in the KYC block) ────────────────────
anchor = "function agentPicker(){"
assert cnt(anchor) == 1
helpers = r"""/* ── Escrow: guest approves, funds move to the host via Flutterwave ────── */
function escHoldCard(b,where){return `<div class='bx2 escb' style='border-color:#f5a524'><div class='r'><span><b>Payment held in escrow</b><br><span class='mut sm'>Your money is safe with Lewura. When everything is intact — as described, keys work, no surprises — approve the release and we pay the host from the held funds (minus the refundable caution fee).</span></span><span class='chip cwt'>Held</span></div><div style='margin-top:8px'><button class='btn' data-escrel='${b.id}'>Approve &amp; release payment</button></div></div>`}
""" + anchor
s = s.replace(anchor, helpers, 1)

# ── 5. release click handler ──────────────────────────────────────────────────
old = "if(c('[data-kyc]')){openKyc();return 1}"
assert cnt(old) == 1
s = s.replace(old, """if(x=c('[data-escrel]')){const bid=x.dataset.escrel;ask('Release the payment?','The held funds are paid out to the host (minus the refundable caution fee). Only release when everything is intact.',()=>{LWAPI.send('/api/bookings/'+encodeURIComponent(bid)+'/release','POST',{}).then(r=>{const b=BK.find(y=>y.id==bid);if(b){b.escrow=r.escrowState;saveBK()}rr();toast(r.escrowState=='RELEASED'?'Payment released to the host':'Release failed — payment still held')}).catch(()=>toast('Could not release — try again or contact support'))});return 1}
""" + old, 1)

# ── 6. weekend percentage: wizard init, price step, validation, staging ──────
old = "wk:{on:false,amt:''}"
assert cnt(old) == 1
s = s.replace(old, "wk:{on:false,pct:''}", 1)
old = "wk:{on:d.wk.on,amt:+d.wk.amt||0}"
assert cnt(old) == 1
s = s.replace(old, "wkPct:d.wk.on?Math.min(100,Math.max(0,Math.round(+d.wk.pct||0))):0", 1)
old = "if(st=='price'){if(!(+d.base>0)){dot('wz_base','Enter your base price');return'Enter a base price per night.'}if(d.wk.on&&!(+d.wk.amt>+d.base)){dot('wz_wk','Must be above the base price');return'The weekend price must be higher than the base price.'}return''}"
assert cnt(old) == 1
s = s.replace(old, "if(st=='price'){if(!(+d.base>0)){dot('wz_base','Enter your base price');return'Enter a base price per night.'}if(d.wk.on&&!(+d.wk.pct>0&&+d.wk.pct<=100)){dot('wz_wk','Enter 1–100');return'Set a weekend surcharge between 1 and 100 percent.'}return''}", 1)
old = "Weekend price (₦ per night)<span class='wzamt'><input id='wz_wk' type='number' min='0' step='1000' placeholder='e.g. 275000' value='${d.wk.amt}'><span class='pct' id='wz_wkp'>${amt(d.wk.amt,+d.base,true)}</span></span></label><small class='mut'>Automatically apply a different nightly rate for Friday, Saturday, and Sunday nights.</small>"
assert cnt(old) == 1
s = s.replace(old, "Weekend surcharge (% on top of the base rate)<span class='wzamt'><input id='wz_wk' type='number' min='1' max='100' step='1' placeholder='e.g. 15' value='${d.wk.pct}'><span class='pct' id='wz_wkp'>${+d.wk.pct>0?'₦'+Math.round(+d.base*(100+ +d.wk.pct)/100).toLocaleString()+' / night':'—'}</span></span></label><small class='mut'>Automatically adds this percentage to the nightly rate for Friday and Saturday nights.</small>", 1)

# ── 7. client pricing: apply weekend pct (Fri/Sat nights, matches backend) ────
old = "function quote(i,ci,co,items){const s=S[i],n=nts(ci,co),st=s[5]*n,gf=(st+CFG.clean)*CFG.gfee,sv=items.reduce((a,x)=>a+x.p,0),sf=sv*CFG.sfee,dep=DEP(i),nr=st+CFG.clean+gf+sv+sf;return{n,rate:s[5],st,cl:CFG.clean,gf,items:items.map(x=>({n:x.n,p:x.p,u:x.u})),sv,sf,tax:0,dep,nr,tot:nr+dep}}"
assert cnt(old) == 1
new = """function quote(i,ci,co,items){const s=S[i],x=lx(i)||{},wp=x.wkPct>0?Math.min(100,x.wkPct):0,n=nts(ci,co);let weN=0;for(let k=0;k<n;k++){const dt=new Date(ci+'T12:00');if([5,6].includes(dt.getUTCDay()))weN++}const weR=wp>0?Math.round(s[5]*(100+wp)/100):0,st=s[5]*(n-weN)+weR*weN,gf=(st+CFG.clean)*CFG.gfee,sv=items.reduce((a,x)=>a+x.p,0),sf=sv*CFG.sfee,dep=DEP(i),nr=st+CFG.clean+gf+sv+sf;return{n,rate:s[5],st,weN,wp,cl:CFG.clean,gf,items:items.map(x=>({n:x.n,p:x.p,u:x.u})),sv,sf,tax:0,dep,nr,tot:nr+dep}}"""
s = s.replace(old, new, 1)

# price breakdown line: weekend nights split
old = "const lines0=p=>`<div class='r'><span>${mon(S[D.i][5])} × ${p.n} night${p.n>1?'s':''}</span><span>${mon(p.st)}</span></div>"
assert cnt(old) == 1
s = s.replace(old, "const lines0=p=>`<div class='r'><span>${mon(S[D.i][5])} × ${p.n-p.weN} night${p.n-p.weN==1?'':'s'}${p.weN?`<br><span class='mut sm'>${mon(Math.round(S[D.i][5]*(100+p.wp)/100))} × ${p.weN} weekend night${p.weN>1?'s':''} (+${p.wp}%)</span>`:''}</span><span>${mon(p.st)}</span></div>", 1)

# ── 8. injected listings + stay page own-link chip ────────────────────────────
old = "owner:'server',hist:[],blocks:br,from:'server'};"
assert cnt(old) == 1
s = s.replace(old, "owner:'server',hist:[],blocks:br,from:'server',wkPct:l.weekendPct||0};", 1)
old = "const ag=AGCODE?`<div class='chip cok' style='margin:0 0 10px'>${ic('users',12)} Referred by agent ${esc(AGCODE)}</div>`:'';"
assert cnt(old) == 1
s = s.replace(old, "const ag=AGCODE?`<div class='chip cok' style='margin:0 0 10px'>${ic('users',12)} Referred by agent ${esc(AGCODE)}</div>${ownAgentCode()==AGCODE?`<div class='chip cwt' style='margin:0 0 10px'>Your own link — booking here yourself earns no commission</div>`:''}`:'';", 1)

open(P, 'w').write(s)
print('client patch 2 applied')

# ── 9. backend: weekendPct in public detail + list, escrow in record response ─
B = '/home/z/my-project/backend/src/routes/listings.routes.ts'
b = open(B).read()
old = "        weekendPrice: true,"
assert b.count(old) == 1
b = b.replace(old, "        weekendPrice: true,\n        weekendPct: true,", 1)
old = "      weekendPrice: l.weekendPrice,"
assert b.count(old) == 1
b = b.replace(old, "      weekendPrice: l.weekendPrice,\n      weekendPct: l.weekendPct,", 1)
open(B, 'w').write(b)
print('listings routes: weekendPct exposed')

B2 = '/home/z/my-project/backend/src/routes/bookings.routes.ts'
b2 = open(B2).read()
old = "booking: { code: result.booking.code, totalAmount: result.booking.totalAmount, status: result.booking.status },"
assert b2.count(old) == 1
b2 = b2.replace(old, "booking: { code: result.booking.code, totalAmount: result.booking.totalAmount, status: result.booking.status, escrowState: result.booking.escrowState },", 1)
open(B2, 'w').write(b2)
print('record response: escrowState')
