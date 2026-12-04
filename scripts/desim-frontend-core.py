"""Frontend de-simulation part 1: labels, dead legacy flows, sim controls, real copy everywhere.
The email-verification banner stays (user's exception) but loses prototype wording."""
P = '/home/z/my-project/frontend/public/index.html'
s = open(P).read()
n = 0

def rep(old, new, why, count=1):
    global s, n
    if old not in s:
        if new in s:
            print('skip (already applied):', why)
            return
        raise AssertionError(f'{why}: missing anchor {old[:70]!r}')
    assert s.count(old) == count, f'{why}: x{s.count(old)} (want {count}) for {old[:70]!r}'
    s = s.replace(old, new, count)
    n += 1
    print('ok:', why)

def cutfn(marker, endmark, why):
    global s, n
    a = s.find(marker)
    b = s.find(endmark, a)
    assert a > -1 and b > a, why
    s = s[:a] + s[b:]
    n += 1
    print('ok:', why)

# ── payment status chips ──────────────────────────────────────────────────────
rep("""const PS={none:['Payment not started','cwt'],initiated:['Payment initiated (simulated)','cwt'],pending:['Payment pending (simulated)','cwt'],success:['Payment received (simulated)','cok'],failed:['Payment failed (simulated)','cno'],refund:['Refund processing (simulated)','cwt']};""",
    """const PS={none:['Payment not started','cwt'],initiated:['Payment initiated','cwt'],pending:['Payment pending','cwt'],success:['Payment received','cok'],failed:['Payment failed','cno'],refund:['Refund processing','cwt']};""",
    'PS labels real')

# ── checkout failed / pending banners (identical in both steps) ───────────────
rep("""<b>Payment failed (simulated)</b><span class='mut sm'>Your booking is not confirmed and nothing was charged. Retrying reuses this same booking, so no duplicate is created.</span>""",
    """<b>Payment failed</b><span class='mut sm'>Your booking is not confirmed and nothing was charged. Retrying reuses this same booking, so no duplicate is created.</span>""", 'failed banner', 2)
rep("""<b>Payment pending (simulated)</b><span class='mut sm'>A previous attempt has no result yet. This booking is not confirmed. Retrying reuses the same booking.</span>""",
    """<b>Payment pending</b><span class='mut sm'>A previous attempt has no result yet. This booking is not confirmed. Retrying reuses the same booking.</span>""", 'pending banners', 2)

# ── add-on chips ──────────────────────────────────────────────────────────────
rep("""${a.auto?'Confirms right after payment (simulated)':'Needs provider acceptance (simulated)'}""",
    """${a.auto?'Confirms right after payment':'Needs provider acceptance'}""", 'add-on chips', 2)

# ── dead "sign-in not connected" branches (auth is always server-backed) ──────
rep("""${authOn()?'':'<p class="simb">Sign-in is not connected yet, so this demo is not tied to an account.</p>'}""",
    "", 'dead auth banner (checkout/pay steps)', 3)
rep("""return`<div class='cfp'><p class='simb'>Prototype: payments, host and provider responses are simulated.</p><h1 class='h1s'>${hd[0]}</h1>""",
    """return`<div class='cfp'><h1 class='h1s'>${hd[0]}</h1>""", 'conf1 prototype line')

# ── conf1 heading + message ───────────────────────────────────────────────────
rep("""hd=b.st=='conf'?['Booking confirmed (simulated)','Your stay is confirmed. Payment success is simulated in this prototype.']:b.st=='host'?['Reservation request sent','Awaiting host approval. This is not a confirmed booking yet.']:ps=='pending'?['Payment pending (simulated)','No payment result yet. This booking is not confirmed.']:['Booking status','Your booking status is shown below.'];""",
    """hd=b.st=='conf'?['Booking confirmed','Your stay is confirmed. Payment received through Flutterwave.']:b.st=='host'?['Reservation request sent','Awaiting host approval. This is not a confirmed booking yet.']:ps=='pending'?['Payment pending','No payment result yet. This booking is not confirmed.']:['Booking status','Your booking status is shown below.'];""",
    'conf1 headings real')

# ── trip status messages ──────────────────────────────────────────────────────
rep("""if(b.st=='unpaid')return ps=='failed'?`<b>Payment failed (simulated)</b><span>Not confirmed and nothing charged. Retrying reuses this booking.</span><button class='btn' data-resume='${b.id}'>Retry payment</button>`:`<b>Payment pending (simulated)</b><span>No payment result yet, so this booking is not confirmed.</span><button class='btn ghost' data-resume='${b.id}'>Review payment</button>`;if(b.st=='host')return`<b>Awaiting host approval</b><span>Payment was received (simulated) but the host has not responded. Not confirmed yet.</span>`;if(b.st=='conf')return`<b>Stay confirmed (simulated)</b><span>Check-in instructions are released ${CFG.ciHrs} hours before arrival. See the Check-in tab.</span>`;if(b.st=='decl')return`<b>Declined by the host</b><span>Refund processing (simulated). Explore other stays.</span><button class='btn ghost' data-go='#'>Find another stay</button>`;if(b.st=='canc')return`<b>Booking cancelled</b><span>Refund follows the provisional policy (simulated).</span>`;return`<b>Stay completed</b><span>Thanks for staying with Lewura.</span>`};""",
    """if(b.st=='unpaid')return ps=='failed'?`<b>Payment failed</b><span>Not confirmed and nothing charged. Retrying reuses this booking.</span><button class='btn' data-resume='${b.id}'>Retry payment</button>`:`<b>Payment pending</b><span>No payment result yet, so this booking is not confirmed.</span><button class='btn ghost' data-resume='${b.id}'>Review payment</button>`;if(b.st=='host')return`<b>Awaiting host approval</b><span>Payment was received but the host has not responded. Not confirmed yet.</span>`;if(b.st=='conf')return`<b>Stay confirmed</b><span>Check-in instructions are released ${CFG.ciHrs} hours before arrival. See the Check-in tab.</span>`;if(b.st=='decl')return`<b>Declined by the host</b><span>Refund processing. Explore other stays.</span><button class='btn ghost' data-go='#'>Find another stay</button>`;if(b.st=='canc')return`<b>Booking cancelled</b><span>Refund follows the cancellation policy.</span>`;return`<b>Stay completed</b><span>Thanks for staying with Lewura.</span>`};""",
    'stMsg real')

# ── service status map ────────────────────────────────────────────────────────
rep("""const m={unpaid:'Not requested until payment succeeds.',await:'Waiting for the provider to accept. No response yet (simulated).',conf:'Confirmed. Provider details are shared once assigned.',decl:'The provider declined this request (simulated). Contact support or book another service.',canc:'Cancelled (simulated). Refunds follow the provisional terms.',done:'Completed.'}[x.st];""",
    """const m={unpaid:'Not requested until payment succeeds.',await:'Waiting for the provider to accept. No response yet.',conf:'Confirmed. Provider details are shared once assigned.',decl:'The provider declined this request. Contact support or book another service.',canc:'Cancelled. Refunds follow the service terms.',done:'Completed.'}[x.st];""",
    'service status map real')
rep("""<span class='mut sm'>Provider: not yet assigned in this prototype</span>""",
    """<span class='mut sm'>Provider details are shared once one is assigned</span>""", 'provider assignment note')
rep("""`<p class='mut sm'>Services are added when you book a stay. Adding one to an existing booking is not available in this prototype.</p>`""",
    """`<p class='mut sm'>Services are added when you book a stay.</p>`""", 'services add note')

# ── reports ───────────────────────────────────────────────────────────────────
rep("""${b.reports.length?b.reports.length+' report(s) recorded on this booking (prototype).':'Tell us if the listing, host, provider or payment is not as expected.'}""",
    """${b.reports.length?b.reports.length+' report(s) recorded on this booking.':'Tell us if the listing, host, provider or payment is not as expected.'}""", 'report count note')
rep("""Booking ${b.id}. Prototype: reports are saved in this browser only.""",
    """Booking ${b.id}. Reports are reviewed by the Lewura team.""", 'report modal note')
rep("""toast('Report recorded (prototype)')""",
    """toast('Report recorded')""", 'report toast')

# ── simulated booking controls: remove demoTools, simAct, handler, call site ──
a = s.find('const demoTools=b=>{')
b = s.find("};", s.find('</details>', a)) + 2
assert a > -1 and b > a
s = s[:a] + s[b:]
n += 1
print('ok: demoTools removed')
a = s.find('function simAct(')
b = s.find('function ', a + 10)
assert a > -1 and b > a
s = s[:a] + s[b:]
n += 1
print('ok: simAct removed')
rep("""if(x=c('[data-sim]')){simAct(x.dataset.sim);return 1}""", "", 'data-sim handler removed')
rep("""${demoTools(b)}""", "", 'demoTools call site removed')
rep("""toast('Booking cancelled (simulated)')""", """toast('Booking cancelled')""", 'cancel toast')
rep("""toast('Service cancelled (simulated)')""", """toast('Service cancelled')""", 'service cancel toast')

# ── trips page prototype lines ────────────────────────────────────────────────
rep("""<p class='mut sm'>Prototype: bookings are saved in this browser only, not in an account or database.</p>""",
    """<p class='mut sm'>Bookings sync to your account automatically.</p>""", 'empty trips note')
rep("""<p class='simb'>Prototype: payments and host or provider responses are simulated. Bookings are saved in this browser only.</p>""",
    "", 'trips prototype line', 2)
rep("""Saved demo data may be unavailable or damaged.""", """Saved data may be unavailable or damaged.""", 'trip error text')
rep("""<button class='btn ghost' data-tr='clear'>Clear saved demo data</button>""",
    """<button class='btn ghost' data-tr='clear'>Clear saved data</button>""", 'clear button label')

# ── pay step: universal Flutterwave (no demo branch) ──────────────────────────
_a = s.find('const srv=(()=>{try{const sid=String((typeof LWsidOf')
_b = s.find('})(),meth=', _a)
assert _a > -1 and _b > _a
s = s[:_a] + 'const meth=' + s[_b + len('})(),meth='):]
n += 1
print('ok: srv removed')

rep("""</div>${srv?'':`<p class='simb'>Demo checkout: this is a sample listing, so the payment step is simulated and nothing is charged.</p>`}`;""",
    """</div>`;""", 'demo checkout banner removed')

# ── pay(): drop the demo flag + demo path ─────────────────────────────────────

old = """,pm:'card',demo:!serverLive,guest:"""
assert old in s
s = s.replace(old, """,pm:'card',guest:""", 1)
n += 1
print('ok: demo flag removed')

a = s.find("""return}
setTimeout(()=>{b.pay.state='pending';D.stage=2;saveBK();if(location.hash=='#/checkout')rr()},700);setTimeout(()=>settle(b,'ok'),1800)}""")
assert a > -1
end = a + len("""return}
setTimeout(()=>{b.pay.state='pending';D.stage=2;saveBK();if(location.hash=='#/checkout')rr()},700);setTimeout(()=>settle(b,'ok'),1800)}""")
s = s[:a] + """return}
if(!serverLive){toast('This sample listing cannot be booked — explore verified stays instead.');pay.busy=0;D.stage=0;rr();return}
}""" + s[end:]
n += 1
print('ok: demo settle path removed')

# ── confirmation demo message branch ──────────────────────────────────────────
rep("""msg=ok?(b.demo?`Your ${b.q.n} night${b.q.n>1?'s':''} stay at ${s[0]} has been reserved. This was a demo checkout — nothing was charged.`:`Your ${b.q.n} night${b.q.n>1?'s':''} stay at ${s[0]} is confirmed. Payment received through Flutterwave.`):""",
    """msg=ok?`Your ${b.q.n} night${b.q.n>1?'s':''} stay at ${s[0]} is confirmed. Payment received through Flutterwave.`:""",
    'confirmation message real only')

# ── settle(): drop reportBooking call (record route removed) ──────────────────
rep("""if(o=='ok'){b.escrow='HELD';applyPaid(b);try{if(typeof LWsync!=='undefined'&&LWsync.reportBooking)LWsync.reportBooking(b)}catch(e){}}saveBK();""",
    """if(o=='ok'){b.escrow='HELD';applyPaid(b)}saveBK();""", 'settle drops reportBooking')

# ── profile / piInfo texts ────────────────────────────────────────────────────
rep("""pay:['Payment','Payments are simulated in this prototype and card details are never stored. Saved payment methods need a connected payment provider.','']""",
    """pay:['Payment','Payments run through Flutterwave. Card details never touch Lewura servers — they are entered on Flutterwave\\u2019s secure checkout page.','']""", 'piInfo payment text')
rep("""priv:['Privacy','Bookings, wishlist and messages in this prototype are saved in this browser only. You can clear them here.',`<button class='btn ghost' data-clear>Clear saved demo data</button>`]""",
    """priv:['Privacy','Your account data lives on Lewura servers. Locally cached copies of your trips and wishlist can be cleared here.',`<button class='btn ghost' data-clear>Clear saved data</button>`]""", 'piInfo privacy text')

# ── services / listing / my-listings stale labels ─────────────────────────────
rep("""<p class='simb'>Prototype: providers shown are sample data. Prices are starting prices, and a booking is a request until the provider confirms.</p>""",
    """<p class='mut sm'>Prices are starting prices; final quotes are confirmed when you book, and a request is pending until the provider confirms.</p>""", 'services header')
rep("""Your listing stays private and is not bookable until Lewura verifies the host and the property. Prototype: only file names are recorded, files are not uploaded.</p>""",
    """Your listing stays private and is not bookable until Lewura verifies the host and the property. Photos and evidence are stored securely and stay private to you and Lewura admins.</p>""", 'list-a-property note')
rep("""<p class='simb'>Prototype: listings are saved in this browser only. Evidence stays private to you and Lewura admins.</p>""",
    """<p class='mut sm'>Evidence stays private to you and Lewura admins.</p>""", 'my listings note', 2)

# ── admin console texts ───────────────────────────────────────────────────────
rep("""admActor=()=>AS.sess&&AS.sess.user?(AS.sess.user.email||AS.sess.user.id):'prototype-admin';""",
    """admActor=()=>AS.sess&&AS.sess.user?(AS.sess.user.email||AS.sess.user.id):'admin';""", 'admin actor')
rep("""<p class='simb'>Prototype console. This demo has no access control: a real console needs an authenticated admin role enforced by the back end. Decisions are saved in this browser only.</p>""",
    """<p class='mut sm'>Decisions are recorded on the server and applied to the live catalog.""", 'admin console note')
rep("""<b>Thanks, we have noted your request.</b><span class='mut sm'>Prototype: it is saved in this browser only. A real system would contact you when something matches.</span>""",
    """<b>Thanks, we have noted your request.</b><span class='mut sm'>Our team reviews applications and will contact you when something matches.</span>""", 'demand note')
rep("""${authOn()?'There are no accounts in this prototype, so we ask for one contact. With accounts connected, this comes from your sign-up.':'Your account has no verified email or phone yet. Add one contact so we can verify you (Tier 1).'}""",
    """Your account has no verified email or phone yet. Add one contact so we can verify you (Tier 1).""", 'kyc contact note')

# ── account modal dead branches ───────────────────────────────────────────────
old = """:`<p class='mut' style='margin:10px 0'>Sign-in is not connected yet, so there are no accounts on this site. Browsing and the booking demo work without one.</p>`}"""
assert s.count(old) == 2, s.count(old)
s = s.replace(old, ":''}", 2)
n += 1
print('ok: account modal dead branches removed')
rep("""<p class='mut sm'>This prototype stores your account in this browser only. Hosting or offering services is a separate step.</p>""",
    """<p class='mut sm'>Your account is stored securely on Lewura servers. Hosting or offering services is a separate step.</p>""", 'account storage text')

# ── email verification (kept per user) — wording only ─────────────────────────
rep("""<p class='simb'>Prototype: no email is sent. Your code is <b>${OB.exp}</b>.</p>""",
    """<p class='simb'>Email delivery is not configured on this host yet — your code is <b>${OB.exp}</b>.</p>""", 'email code banner')
rep("""toast('Verification code sent (simulated)')""", """toast('Verification code sent — it is shown in the banner')""", 'code sent toast')
rep("""obErr('That code is not correct. Check the code shown in the prototype banner.');""",
    """obErr('That code is not correct. Check the code shown in the banner.');""", 'code error text')
rep("""toast('A new code was sent (simulated)');""", """toast('A new code was generated — it is shown in the banner');""", 'resend toast')
rep("""obErr('Google sign-in is not connected in this prototype. Continue with email instead.');""",
    """obErr('Google sign-in is not connected yet. Continue with email instead.');""", 'google note')
rep("""obErr('Apple sign-in is not connected in this prototype. Continue with email instead.');""",
    """obErr('Apple sign-in is not connected yet. Continue with email instead.');""", 'apple note')

# ── footer + comment ──────────────────────────────────────────────────────────
rep("""<p class='fcp'>© 2026 Lewura. Sample listings, prices, ratings and testimonials are illustrative placeholders. Photos from Unsplash contributors.</p>""",
    """<p class='fcp'>© 2026 Lewura. Photos from Unsplash contributors.</p>""", 'footer disclaimer')
rep("""/* ===== home tabs (Stays / Services — exactly as in the prototype) ===== */""",
    """/* ===== home tabs (Stays / Services) ===== */""", 'home tabs comment')

# ── dead legacy single-trip flow (pay0/trip0/bk0 saved bookings without payment) ─
cutfn('function pay0(){', 'function wish(){', 'dead pay0 flow removed')
a = s.find('const trip0=()=>{')
if a > -1:
    b = s.find('function route()', a)
    assert b > a
    s = s[:a] + s[b:]
    n += 1
    print('ok: dead trip0 removed')
a = s.find('const bk0=()=>{')
if a > -1:
    b = s.find('const stay0=()', a)
    assert b > a
    s = s[:a] + s[b:]
    n += 1
    print('ok: dead bk0 removed')

open(P, 'w').write(s)
print(f'{n} core patches applied')
