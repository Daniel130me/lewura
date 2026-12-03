#!/usr/bin/env python3
"""Patch the client for the agent promote flow:
- catalog-driven picker (search + tiles) instead of browser-local listings
- referral links carry ?lid=<server id> so they resolve in ANY browser
- guest-side resolver fetches the live listing by id and renders it
- redesigned dashboard (stat tiles, thumbs, always-available links)
- menu item label swaps to 'Agent dashboard' for active agents
"""
import re

P = '/home/z/my-project/frontend/public/index.html'
s = open(P).read()
count = lambda a: s.count(a)

# ── 1. AGMD gets a catalogue cache + helpers (hueOf, agLidOpen) ──────────────
old = "let AGMD={me:null,stats:null,listings:[],earnings:[],loaded:0,loading:0};"
new = """let AGMD={me:null,stats:null,listings:[],earnings:[],cat:[],loaded:0,loading:0};
function hueOf(id){let h=0;for(let k=0;k<String(id).length;k++)h=(h*31+String(id).charCodeAt(k))%360;return h}
let AGLID={busy:{}};
/* A referral link opened in a browser that has never seen the listing: fetch
   the live listing by id and inject it into the local catalogue, then render. */
function agLidOpen(lid){if(AGLID.busy[lid])return;AGLID.busy[lid]=1;(async()=>{try{const r=await fetch('/api/listings/'+encodeURIComponent(lid));const d=await r.json();const l=d&&d.listing;if(!l)throw 0;const br=(d.bookedRanges||[]).map(b=>[String(b.from||b.checkIn||'').slice(0,10),String(b.to||b.checkOut||'').slice(0,10)]).filter(b=>b[0]&&b[1]);const s=[l.title,l.city,l.bedrooms,l.beds||l.bedrooms,l.maxGuests,l.pricePerNight,0,0,hueOf(l.id),''];const x={type:l.propertyType||'Apartment',beds:l.beds||l.bedrooms,amen:(l.amenities||[]).slice(0,6).length?(l.amenities||[]).slice(0,6):['Wi-Fi','Air conditioning'],rules:['No parties','No smoking'],desc:(l.description&&l.description.length>=40)?l.description:'Verified live listing served by Lewura. All details, photos and house rules are maintained by the host on the platform.',addr:'Exact address shared after booking',geo:GEO[l.city]||[6.45,3.47],pol:'flex',host:{name:(l.host&&l.host.name)||'Lewura host',verified:true},vs:'verified',reason:'',checks:{auth:1,walk:1,loc:1},evid:[],media:{n:Math.max(3,(window.CFG&&CFG.minPhotos)||3),ok:true,names:[]},owner:'server',hist:[],blocks:br,from:'server'};S.push(s);SP.push('');LX[S.length-1]=Object.assign({},x,{sid:l.id});D.i=S.length-1;D.ad=[];D.key=null;D.sd={};D.g=Math.min(S[D.i][4],D.g||ng());try{stays()}catch(e){}pg(stay())}catch(e){toast('That property link is no longer live.')}finally{delete AGLID.busy[lid]}})()}"""
assert count(old) == 1, 'AGMD anchor'
s = s.replace(old, new, 1)

# ── 2. route(): resolve ?lid= to the right listing (local or fetched) ───────
old = "if(D.i!=+m[1]){D.ad=[];D.key=null;D.sd={};D.g=0}D.i=+m[1];"
new = """if(D.i!=+m[1]){D.ad=[];D.key=null;D.sd={};D.g=0}D.i=+m[1];const lidm=(aq.match(/lid=([A-Za-z0-9_-]{10,40})/)||[])[1];if(lidm){const li=typeof LWindexOf==='function'?LWindexOf(lidm):null;if(li!=null){if(li!=D.i){D.i=li;D.ad=[];D.key=null;D.sd={};D.g=0}}else if(!(lx(D.i)&&lx(D.i).sid==lidm)){agLidOpen(lidm);return}}"""
assert count(old) == 1, 'route anchor'
s = s.replace(old, new, 1)

# ── 3. menu label swap on every route render ────────────────────────────────
old = "function route(){const h=location.hash,p=$('#pg');let m;"
new = """function route(){const h=location.hash,p=$('#pg');let m;try{const agb=$('#mn [data-go="#/agent"] span');if(agb)agb.innerHTML=(isAgentUser()?'Agent dashboard':'Agent programme')+'<small>Promote stays you love and earn</small>'}catch(e){}"""
assert count(old) == 1, 'route() head anchor'
s = s.replace(old, new, 1)

# ── 4. loadProfile refreshes the header so the label updates after login ────
old = "if(r.ok&&Array.isArray(r.data))AS.profile=r.data[0]||null}"
new = "if(r.ok&&Array.isArray(r.data))AS.profile=r.data[0]||null;try{renderAcct()}catch(e){}}"
assert count(old) == 1, 'loadProfile anchor'
s = s.replace(old, new, 1)

# ── 5. picker: add-to-promote uses the server id directly ────────────────────
old = "if(x=c('[data-agpick]')){const i=+x.dataset.agpick;LWAPI.send('/api/agents/listings','POST',{listingId:LWsidOf(i)}).then(()=>{$('#ov').classList.remove('on');toast('Property added — your referral link is ready');loadAgentData(1)}).catch(()=>toast('Could not add that property'));return 1}"
new = "if(x=c('[data-agpick]')){LWAPI.send('/api/agents/listings','POST',{listingId:x.dataset.agpick}).then(()=>{$('#ov').classList.remove('on');toast('Property added — your referral link is ready');loadAgentData(1)}).catch(()=>toast('Could not add that property'));return 1}"
assert count(old) == 1, 'agpick handler anchor'
s = s.replace(old, new, 1)

# ── 6. copy handler: message depends on what was copied ──────────────────────
old = "if(x=c('[data-agcopy]')){const url=x.dataset.agcopy;if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(url).then(()=>toast('Link copied')).catch(()=>toast(url))}else toast(url);return 1}"
new = "if(x=c('[data-agcopy]')){const url=x.dataset.agcopy,okm=url.indexOf('/#/stay/')>=0?'Referral link copied':'Agent code copied';if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(url).then(()=>toast(okm)).catch(()=>toast(url))}else toast(url);return 1}"
assert count(old) == 1, 'agcopy handler anchor'
s = s.replace(old, new, 1)

# ── 7. agLink: always include ?lid= when a server id is known ────────────────
old = "function agLink(i){if(!AGMD.me)return'';return location.origin+'/#/stay/'+i+'?agent='+AGMD.me.code}"
new = "function agLink(i,sid){if(!AGMD.me)return'';sid=sid||(typeof LWsidOf==='function'?LWsidOf(i):null);return location.origin+'/#/stay/'+(i>0?i:0)+'?agent='+AGMD.me.code+(sid?'&lid='+encodeURIComponent(sid):'')}"
assert count(old) == 1, 'agLink anchor'
s = s.replace(old, new, 1)

# ── 8. dashboard body: stat tiles, thumbs, always-working links ──────────────
i0 = s.index("return`<section class='w'><h1 class='h1s'>Agent dashboard</h1>")
i1 = s.index('</section>`}', i0) + len('</section>`}')
dash = """return`<section class='w'><div class='hwel'><h1 class='h1s'>Agent dashboard</h1><p class='mut'>Share links. Earn on every completed booking — automatically.</p></div><div class='bx2' style='margin-top:12px'><div class='r'><div><b>${esc(me.name||'Agent')}</b><br><span class='mut sm'>Agent code <span class='chip cnu'>${esc(me.code)}</span></span></div><span class='chip cok'>${ic('check',12)} Active</span></div><div style='margin-top:8px'><button class='btn ghost sm2' data-agcopy='${esc(me.code)}'>Copy agent code</button></div><div class='agts'>${[['users',st.listings,'Properties promoted'],['sparkles',st.clicks,'Link clicks'],['cal',st.bookingsDriven,'Bookings credited'],['card',mon(st.lifetimeKobo),'Lifetime earnings'],['shield',mon(st.earnedKobo),'Awaiting payout'],['check',mon(st.paidOutKobo),'Paid out']].map(([i2,v,l2])=>`<div>${ic(i2,18)}<b>${v}</b><span>${l2}</span></div>`).join('')}</div><p class='mut sm'>Commission percentages are set platform-wide by the admin and are paid from the platform share — the guest price never changes. Your code rides along on every link you share; the credit is automatic.</p></div><div class='r' style='margin:16px 0 10px'><h2 class='trh' style='margin:0'>Properties you promote</h2><button class='btn sm2' data-agadd>${ic('users',16)} Add property</button></div>${AGMD.listings.length?AGMD.listings.map(l=>{const i=typeof LWindexOf==='function'?LWindexOf(l.listingId):null;const link=agLink(i||0,l.listingId);return`<article class='bx2 agpc'><div class='r'><div style='display:flex;gap:10px;align-items:center;min-width:0'><span class='agth' style='background:hsl(${hueOf(l.listingId)} 62% 46%)'>${esc((l.title||'?')[0])}</span><div style='min-width:0'><b>${esc(l.title)}</b><br><span class='mut sm'>${esc(l.city)} · ${mon(l.pricePerNight)} / night</span></div></div><span class='chip ${l.listingStatus=='ACTIVE'?'cok':'cwt'}'>${l.listingStatus=='ACTIVE'?'Live':'Not live'}</span></div><div class='r' style='margin-top:8px'><input readonly value='${esc(link)}' style='flex:1;min-width:0' onclick='this.select()'><button class='btn sm2' data-agcopy='${esc(link)}'>Copy link</button></div><div class='agts agts3'><div>${ic('sparkles',16)}<b>${l.clicks}</b><span>Clicks</span></div><div>${ic('cal',16)}<b>${l.bookings}</b><span>Bookings</span></div><div>${ic('card',16)}<b>${mon(l.earnedKobo)}</b><span>Earned</span></div></div><div style='margin-top:8px'><button class='btn ghost sm2' data-agdel='${esc(l.listingId)}'>Stop promoting</button></div></article>`}).join(''):`<div class='bx2'><b>No properties yet</b><span class='mut sm'>Pick live, verified properties to champion — each one gets its own referral link you can share anywhere.</span><div><button class='btn' data-agadd>Choose a property</button></div></div>`}<h2 class='trh'>Earnings</h2>${AGMD.earnings.length?`<div class='bx2'>${AGMD.earnings.map(e=>`<div class='r'><span><b>${mon(e.amountKobo)}</b> · ${esc(e.bookingCode)}<br><span class='mut sm'>${esc(e.listing||'Booking')} · ${new Date(e.createdAt).toLocaleDateString()}</span></span><span class='chip ${e.status=='PAID_OUT'?'cnu':'cwt'}'>${e.status=='PAID_OUT'?'Paid out':'Awaiting payout'}</span></div>`).join('')}<p class='mut sm'>Payouts are sent by the Lewura team and marked paid on your account.</p></div>`:`<div class='bx2'><b>No earnings yet</b><span class='mut sm'>Share your links — you earn when a guest completes payment through one.</span></div>`}</section>`}"""
s = s[:i0] + dash + s[i1:]

# ── 9. picker: catalogue-driven with search ──────────────────────────────────
old = re.search(r"function agentPicker\(\)\{if\(!AGMD\.me\)return;.*$", s, re.M).group(0)
picker = """function agentPicker(){if(!AGMD.me)return;$('#md').innerHTML=`<button class='x' aria-label='Close'>✕</button><h2>Choose a property to promote</h2><p class='mut sm'>Only live, verified properties are eligible. Pick as many as you like — each gets its own referral link.</p><input class='agq' id='ag_q' placeholder='Search by title or area…' oninput='agPickerRender()'><div class='agcat' id='ag_cat'><p class='mut' style='margin-top:8px'>Loading live properties…</p></div>`;$('#ov').classList.add('on');LWAPI.get('/api/agents/catalog').then(function(d){AGMD.cat=d.items||[];agPickerRender()}).catch(function(){const el=$('#ag_cat');if(el)el.innerHTML=`<p class='mut' style='margin-top:8px'>Could not load the catalogue. Close this and try again.</p>`})}
function agPickerRender(){const el=$('#ag_cat');if(!el)return;const q=(($('#ag_q')||{}).value||'').trim().toLowerCase();const mine={};AGMD.listings.forEach(function(l){mine[l.listingId]=1});const items=(AGMD.cat||[]).filter(function(c2){return !mine[c2.id]&&(!q||(c2.title+' '+c2.city).toLowerCase().includes(q))});el.innerHTML=items.length?items.map(function(c2){return `<div class='agci' data-agpick='${esc(c2.id)}'><span class='agth' style='background:hsl(${hueOf(c2.id)} 62% 46%)'>${esc((c2.title||'?')[0])}</span><span class='agcx'><b>${esc(c2.title)}</b><br><span class='mut sm'>${esc(c2.city)} · ${esc(c2.propertyType||'')} · ${mon(c2.pricePerNight)} / night${c2.rating?` · ★ ${c2.rating.toFixed(1)}`:''}</span></span><span class='agplus'>+</span></div>`}).join(''):`<p class='mut' style='margin-top:8px'>${q?'No property matches that search.':(AGMD.cat||[]).length?'You already promote every live property — nice work!':'No live properties to promote yet. New verified stays appear here as soon as hosts publish them.'}</p>`}"""
s = s.replace(old, picker, 1)

# ── 10. CSS ───────────────────────────────────────────────────────────────────
css = """.agts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:14px 0 4px}
.agts div{border:1px solid var(--ln,#e7e5e4);border-radius:14px;padding:12px;display:grid;gap:3px}
.agts div svg{opacity:.6}
.agts b{font-size:20px;line-height:1}
.agts span{color:var(--mut,#78716c);font-size:12px}
.agts3{grid-template-columns:repeat(3,1fr)}
.agcat{display:grid;gap:8px;margin-top:10px;max-height:52vh;overflow:auto;padding-right:2px}
.agci{display:flex;gap:10px;align-items:center;border:1px solid var(--ln,#e7e5e4);border-radius:12px;padding:8px 12px 8px 8px;cursor:pointer;text-align:left;font:inherit;background:none;width:100%}
.agci:hover{border-color:#111}
.agth{width:44px;height:44px;border-radius:10px;display:grid;place-items:center;color:#fff;font-weight:700;flex:none}
.agcx{flex:1;min-width:0;line-height:1.35}
.agq{width:100%;margin-top:10px;padding:10px 14px;border:1px solid var(--ln,#e7e5e4);border-radius:12px;font:inherit}
.agplus{font-weight:700;font-size:22px;color:#78716c;flex:none}
@media (max-width:640px){.agts3{grid-template-columns:repeat(3,1fr)}}"""
assert count('</style>') == 1, 'style anchor'
s = s.replace('</style>', css + '\n</style>', 1)

open(P, 'w').write(s)
print('client patched')
