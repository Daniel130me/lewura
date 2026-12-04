"""Frontend host dashboard de-simulation — short verified anchors + marker slices only."""
P = '/home/z/my-project/frontend/public/index.html'
s = open(P).read()
n = 0

def rep(old, new, why, count=1):
    global s, n
    if old not in s:
        if new in s:
            print('skip (already applied):', why)
            return
        raise AssertionError(f'{why}: missing anchor {old[:80]!r}')
    assert s.count(old) == count, f'{why}: x{s.count(old)} (want {count})'
    s = s.replace(old, new, count)
    n += 1
    print('ok:', why)

def slice_rep(start, end, new, why):
    global s, n
    a = s.find(start)
    b = s.find(end, a)
    assert a > -1 and b > a, why
    s = s[:a] + new + s[b:]
    n += 1
    print(f'ok: {why} (sliced {b - a} chars)')

# 1. HDM state var
rep("var HDM='real',HMODE=false,", "var HMODE=false,", 'HDM state removed')

# 2. sampleData gone (slice to realData)
slice_rep('function sampleData(){', 'function realData(){', '', 'sampleData removed')

# 3. realData + hd -> server-backed data + loader (slice to const upc=)
NEW = """function realData(){const mine=ownL(),ids=new Set(mine),bks=BK.filter(b=>ids.has(b.stay)).map(b=>({id:b.id,i:b.stay,guest:(b.guest&&b.guest.n)||'Guest',ci:b.ci,co:b.co,st:b.st,real:1}));return{bal:0,pend:0,month:0,pct:null,rating:null,reviews:0,active:mine.filter(pub).length,listings:mine.map(i=>({i,title:S[i][0],status:lx(i).vs,up:bks.filter(b=>b.i==i&&['conf','host'].includes(b.st)&&b.co>=tmr(0)).length})),bank:bankGet(),bookings:bks,tx:[],reviewsL:0}}
let HOSTD=null;
function hd(){if(!HOSTD)HOSTD=realData();HOSTD.status='ok';return HOSTD}
/* Server truth for the dashboard: escrow ledger + real bookings on the
   host's listings. Local catalog entries provide titles/photos by index. */
function loadHostData(){if(!(typeof LWAPI!=='undefined'&&LWAPI.tok()))return;const d=hd();
LWAPI.get('/api/host/overview').then(o=>{d.bal=o.heldAmount||0;d.pend=o.paidOutAmount||0;d.month=o.earningsTotal||0;if(o.listings&&typeof o.listings.active==='number')d.active=o.listings.active;rr()}).catch(()=>{});
LWAPI.get('/api/host/bookings').then(r=>{const mine=ownL();const rows=(r.items||[]).map(b=>{const li=(typeof LWindexOf==='function'&&b.listing&&b.listing.id)?LWindexOf(b.listing.id):null;const i=li!=null?li:-1;const gname=[b.guest&&b.guest.firstName,b.guest&&b.guest.lastName].filter(Boolean).join(' ')||'Guest';const st=b.status==='PAID'||b.status==='CONFIRMED'?'conf':b.status==='REQUESTED'?'host':b.status==='CANCELLED'?'canc':b.status==='DECLINED'?'decl':'unpaid';return{id:b.code,i,guest:gname,ci:b.checkIn||'',co:b.checkOut||'',st,real:1}});d.bookings=rows.filter(x=>x.i>=0&&mine.includes(x.i));rr()}).catch(()=>{})}
window.LWloadHostData=loadHostData;
"""
slice_rep('function realData(){', 'const upc=', NEW, 'real data from server')

# 4. alertsOf demo guard
rep("own.forEach(l=>{const x=lx(l.i);if(d.demo)return;", "own.forEach(l=>{const x=lx(l.i);", 'alertsOf demo guard removed')

# 5. dashboard note (marker: note=d.demo? .. two closing paragraph+backticks)
_a = s.find('note=d.demo?')
assert _a > -1
_b = s.find('</p>`:`', _a)
_b2 = s.find('</p>`', _b + 8) + len('</p>`')
s = s[:_a] + "note=`<p class='mut sm'>Figures come from live bookings on your listings. Payments are held per stay and released to you 24 hours after check-in.</p>`" + s[_b2:]
n += 1
print('ok: dash note real')

# 6. empty guard + balance label
rep("${!d.demo&&!d.listings.length?dshEmpty():''}", "${!d.listings.length?dshEmpty():''}", 'dash empty guard')
rep("<section class='hpan' aria-label='Earnings and payouts'><div><small>Available balance</small>",
    "<section class='hpan' aria-label='Earnings and payouts'><div><small>Held payments (release pending)</small>", 'dash balance label')

# 7. Prototype controls details block (marker slice)
_a = s.find("<details class='demo'><summary>Prototype controls</summary>")
assert _a > -1
_b = s.find('</details>', _a) + len('</details>')
s = s[:_a] + s[_b:]
n += 1
print('ok: prototype controls removed')

# 8. the three "Sample data for preview." bare notes
rep("${d.demo?`<p class='simb'>Sample data for preview.</p>`:''}", "", 'sample-preview notes removed', 3)

# 9. hostBooking detail note
rep("chipTxt(b.st)}</p></div>${d.demo?`<p class='simb'>Sample data for preview.</p>`:''}",
    "chipTxt(b.st)}</p></div>", 'booking detail note removed')

# 10. calendar branches
rep("""Manage when each property can be booked.</p></div>${d.demo?`<p class='simb'>Sample data for preview. Availability can only be edited on your real listings.</p>`:''}""",
    """Manage when each property can be booked.</p></div>""", 'calendar demo note removed')
rep("<h3 style='font-size:14px;margin:12px 0 4px'>Blocked dates</h3>${d.demo?`<p class='mut sm'>None in sample data.</p>`:(blocked(i).length?",
    "<h3 style='font-size:14px;margin:12px 0 4px'>Blocked dates</h3>${blocked(i).length?", 'calendar blocked branch')
rep("</div>`).join(''):`<p class='mut sm'>No blocked dates. The property is open for bookings.</p>`)}${d.demo?'':`<div class='cr'>",
    "</div>`).join(''):`<p class='mut sm'>No blocked dates. The property is open for bookings.</p>}<div class='cr'>", 'calendar form guard')

# 11. earnings ledger copy
rep("""<p class='mut'>Available funds, pending release and payout history.</p></div>${d.demo?`<p class='simb'>Sample data for preview. These figures are not real.</p>`:`<p class='simb'>Prototype: no payout ledger or payment provider is connected, so there are no transactions yet.</p>`}<section class='hpan'><div><small>Available balance</small><div class='hbal'>${m2(d.bal)}</div><small>Funds you can withdraw now</small></div><div><small>Pending release</small><div class='hpend'>${m2(d.pend)}</div><small>Not yet withdrawable</small></div><div class='hpa'><button class='btn' data-wd>Withdraw to bank</button></div></section>""",
    """<p class='mut'>Payments held on your bookings, released payouts and history.</p></div><section class='hpan'><div><small>Held payments (release pending)</small><div class='hbal'>${m2(d.bal)}</div><small>Released to you 24 hours after each check-in</small></div><div><small>Paid out to your bank</small><div class='hpend'>${m2(d.pend)}</div><small>Completed Flutterwave transfers</small></div><div class='hpa'><button class='btn' data-bank>Payout account</button></div></section>""", 'earnings ledger real')
rep("${esc(bk.name)}${d.demo?'':' · Bank ownership verification is required before payouts and is not connected yet.'}</span>`",
    "${esc(bk.name)}</span>`", 'bank ownership note')

# 12. reviews: drop the fake-review demo branch (honest empty state stays)
rep("<div class='hcard'>${d.demo?[0,1,2].map(k=>{const r=REV[k];return`<div class='hlp'><span class='av'>${r[0][0]}</span><div><b>${r[0]}</b> <span class='mut sm'>${r[1]} · ${r[2]}</span><br><span>${esc(r[3])}</span><br><span class='mut sm'>${esc(S[d.listings[k].i][0])}</span></div></div>`}).join(''):`",
    "<div class='hcard'>", 'fake reviews branch removed')

# 13. wdModal (slice to bankModal)
slice_rep('function wdModal(){', 'function bankModal(){',
          """function wdModal(){const d=hd();if(d.status!='ok')return;infoM('How payouts work',`<p class='mut'>Each guest payment is held by Lewura. It is transferred to your verified bank account through Flutterwave when the booking is released — automatically 24 hours after check-in, or earlier when you approve a release from the booking page.</p><p class='mut sm' style='margin-top:8px'>No separate withdrawal step is needed.</p>`,`${d.bank?'':`<button class='btn' data-bank>Add bank details</button>`}`)}
""", 'withdraw modal honest')

open(P, 'w').write(s)
print(f'{n} host patches applied')
