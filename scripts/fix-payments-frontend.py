"""Frontend: real Flutterwave checkout (no simulated payment UI), hosted-redirect pay, return handler."""
P = '/home/z/my-project/frontend/public/index.html'
s = open(P).read()
n = 0

def rep(old, new, why, count=1):
    global s, n
    assert s.count(old) == count, f'anchor x{s.count(old)} (want {count}): {why}'
    s = s.replace(old, new, count)
    n += 1
    print('ok:', why)

# ── 1. prototype payment banners -> real Flutterwave copy (all occurrences) ──
rep("<p class='simb'>Prototype: payments, host and provider responses are simulated. No real money moves.</p>",
    "<p class='simb'>Payments are processed securely by Flutterwave — card, bank transfer or USSD. Lewura never sees or stores your card details.</p>",
    'prototype payment banner replaced', 2)

# ── 2. summary step: real payment box + button ──
rep("""<div class='bx2'><h2>Payment (simulated)</h2><p class='mut sm'>No real payment is taken. Card, bank transfer and USSD need a payment provider and back end, which are not connected yet.</p><label class='f'>Simulated outcome (demo only)<select id='sim'><option value='ok'>Payment succeeds</option><option value='pending'>Payment stays pending</option><option value='fail'>Payment fails</option></select><em></em></label></div>""",
    """<div class='bx2'><h2>Payment</h2><p class='mut sm'>You will pay <b>${mon(p.tot)}</b> through Flutterwave's secure checkout — card, bank transfer or USSD — and be brought straight back here.</p></div>""",
    'summary payment box real')

rep("""<button class='btn' data-pay ${busy||un?'disabled':''}>${busy?'Processing (simulated)…':rq?'Request to book and pay (simulated)':ps=='failed'?'Retry payment (simulated)':'Pay now (simulated)'}</button>""",
    """<button class='btn' data-pay ${busy||un?'disabled':''}>${busy?'Processing…':rq?'Request to book and continue to payment':ps=='failed'?'Retry payment':'Continue to payment'}</button>""",
    'summary pay button real')

# ── 3. pay step: single Flutterwave method, no sim select, no demo card fields ──
rep("""const pm=D.pm||'card',meth=`<div class='bx2 pmc'><label class='pmr'><span>${ic('card',20)} Credit or debit card</span><input type='radio' name='pm' value='card' ${pm=='card'?'checked':''}></label>${pm=='card'?`<div class='pmf'><p class='simb' style='margin:0'>Demo only. Do not enter real card details. Nothing is stored or sent.</p>${F('cn','Card number','text','4242 4242 4242 4242')}<div class='g2'>${F('cx','Expiry date','text','MM/YY')}${F('cv','CVC','text','123')}</div></div>`:''}<label class='pmr'><span>${ic('bank',20)} Bank transfer</span><input type='radio' name='pm' value='bank' ${pm=='bank'?'checked':''}></label>${pm=='bank'?`<div class='pmf'><p class='mut sm'>With a payment provider connected, you would get a one-time account number to transfer ${mon(p.tot)} to. Transfers confirm after the bank reports them, so the booking waits until then.</p></div>`:''}</div>`;""",
    """const srv=(()=>{try{const sid=String(sidOf(D.i));return authOn()&&sessOk()&&sid&&sid.indexOf('seed:')!==0}catch(e){return false}})(),meth=`<div class='bx2'><h2>Pay with Flutterwave</h2><p class='mut sm'>Secure checkout — card, bank transfer or USSD. You will be redirected to Flutterwave and brought straight back to Lewura.</p><div class='r' style='justify-content:flex-start;gap:10px'><span>${ic('card',20)}</span><span><b>${mon(p.tot)}</b> — one secure payment</span></div></div>${srv?'':`<p class='simb'>Demo checkout: this is a sample listing, so the payment step is simulated and nothing is charged.</p>`}`;""",
    'pay step single Flutterwave method')

rep("""<div class='bx2'><label class='f'>Simulated outcome (demo only)<select id='sim'><option value='ok'>Payment succeeds</option><option value='pending'>Payment stays pending</option><option value='fail'>Payment fails</option></select><em></em></label></div>${escCard()}""",
    """${escCard()}""",
    'sim outcome select removed from pay step')

rep("""<button class='btn' style='width:100%;min-height:50px' data-pay ${busy||un?'disabled':''}>${busy?'Processing (simulated)…':ps=='failed'?'Retry payment (simulated)':'Confirm payment (simulated)'}</button>""",
    """<button class='btn' style='width:100%;min-height:50px' data-pay ${busy||un?'disabled':''}>${busy?'Redirecting to Flutterwave…':ps=='failed'?'Retry payment':'Pay '+mon(p.tot)+' securely'}</button>""",
    'pay step button real')

# ── 4. pay(): real server path, demo fallback ──
rep("""if(BK.some(b=>b.key!=D.key&&b.stay==D.i&&b.ci==D.ci&&b.co==D.co&&!['canc','decl'].includes(b.st))){toast('You already have a booking for these dates. See My Trip.');return}
const svcs=D.ad.map(k=>({n:AD[k].n,p:AD[k].p,u:AD[k].u,auto:AD[k].auto,st:'unpaid',date:(R.sd[k]||{}).d,time:(R.sd[k]||{}).t}));let b=ex;if(!b){b={id:'LWR-'+uid(),key:D.key,created:Date.now(),reports:[]};BK.unshift(b)}
Object.assign(b,{stay:D.i,req:REQ(D.i),ci:D.ci,co:D.co,g:D.g,svcs,q:p,st:'unpaid',pm:D.pm||'card',guest:{n:R.name,ph:R.phone,em:R.email},agent:AGCODE||b.agent||'',pay:{state:'initiated',tries:((b.pay||{}).tries||0)+1}});
['cn','cx','cv'].forEach(id=>{const e=$('#f_'+id);if(e)e.value=''});bcur=b.id;saveBK();pay.busy=1;D.stage=1;rr();setTimeout(()=>{b.pay.state='pending';D.stage=2;saveBK();if(location.hash=='#/checkout')rr()},700);setTimeout(()=>settle(b,D.sim),1800)}""",
    """if(BK.some(b=>b.key!=D.key&&b.stay==D.i&&b.ci==D.ci&&b.co==D.co&&!['canc','decl'].includes(b.st))){toast('You already have a booking for these dates. See My Trip.');return}
const svcs=D.ad.map(k=>({n:AD[k].n,p:AD[k].p,u:AD[k].u,auto:AD[k].auto,st:'unpaid',date:(R.sd[k]||{}).d,time:(R.sd[k]||{}).t}));let b=ex;if(!b){b={id:'LWR-'+uid(),key:D.key,created:Date.now(),reports:[]};BK.unshift(b)}
const sid=(()=>{try{const x=String(sidOf(D.i));return x&&x.indexOf('seed:')!==0?x:''}catch(e){return''}})(),serverLive=authOn()&&sessOk()&&sid&&typeof LWAPI!=='undefined'&&LWAPI.tok();
Object.assign(b,{stay:D.i,req:REQ(D.i),ci:D.ci,co:D.co,g:D.g,svcs,q:p,st:'unpaid',pm:'card',demo:!serverLive,guest:{n:R.name,ph:R.phone,em:R.email},agent:AGCODE||b.agent||'',pay:{state:'initiated',tries:((b.pay||{}).tries||0)+1}});
bcur=b.id;saveBK();pay.busy=1;D.stage=1;rr();
if(serverLive){(async()=>{try{
const AID={'Airport transfer':'airport-transfer','Private chef':'private-chef'};
const cr=await LWAPI.send('/api/bookings','POST',{listingId:sid,checkIn:D.ci,checkOut:D.co,adults:D.g,children:0,pets:0,addOnIds:D.ad.map(k=>AID[AD[k].n]).filter(Boolean),agentCode:AGCODE||undefined});
b.server=cr.code;
const pr=await LWAPI.send('/api/bookings/'+encodeURIComponent(cr.code)+'/pay','POST',{method:'CARD'});
b.pay.ref=pr.reference;b.pay.state='pending';saveBK();
if(pr.pending&&pr.paymentLink){D.stage=2;rr();toast('Opening Flutterwave secure checkout…');setTimeout(()=>{location.href=pr.paymentLink},800);return}
// no-key dev fallback: the backend settled the charge immediately
b.escrow='HELD';applyPaid(b);saveBK();pay.busy=0;D.stage=0;D.key=null;D.ad=[];D.sd={};D.cs='review';D.rv=null;if(location.hash=='#/checkout')location.hash='#/confirmation';else toast('Payment result updated. See My Trip.');
}catch(e){pay.busy=0;D.stage=0;if(b){b.pay.state='failed';saveBK()}rr();const m=String((e&&e.message)||e);toast(/403/.test(m)?'Verify your identity (Tier 2) before paying.':/409/.test(m)?'Those dates were just taken — pick other dates.':/401/.test(m)?'Please sign in again and retry the payment.':'Payment could not be started — try again.')}}})();
return}
setTimeout(()=>{b.pay.state='pending';D.stage=2;saveBK();if(location.hash=='#/checkout')rr()},700);setTimeout(()=>settle(b,'ok'),1800)}""",
    'pay() real path + demo fallback')

# ── 5. confirmation message: real for server bookings, simulated for demo ──
rep("""msg=ok?`Your ${b.q.n} night${b.q.n>1?'s':''} stay at ${s[0]} has been reserved. Payment success is simulated in this prototype.`:""",
    """msg=ok?(b.demo?`Your ${b.q.n} night${b.q.n>1?'s':''} stay at ${s[0]} has been reserved. This was a demo checkout — nothing was charged.`:`Your ${b.q.n} night${b.q.n>1?'s':''} stay at ${s[0]} is confirmed. Payment received through Flutterwave.`):""",
    'confirmation message real vs demo')

# ── 6. escrow copy: held funds are real now ──
rep("""<p class='mut'>This is how Lewura intends your payment to work: your money is held in a secure account and only released to the host 24 hours after a successful check-in.</p><p class='simb' style='margin:0'>Prototype: no escrow account exists yet and no money moves. Final holding and payout rules depend on the payment partner and legal review.</p>""",
    """<p class='mut'>Your payment is held by Lewura and released to the host 24 hours after a successful check-in, minus the refundable caution fee which is returned to you.</p><p class='simb' style='margin:0'>Funds move through Flutterwave. Release times and dispute rules are published in the terms before launch.</p>""",
    'escrow modal copy real')
rep("""<p>Intended model: your payment is held and released to the host 24 hours after a successful check-in. Not active in this prototype. <button class='lnk sm' data-esc>Learn more</button></p>""",
    """<p>Your payment is held and released to the host 24 hours after a successful check-in. <button class='lnk sm' data-esc>Learn more</button></p>""",
    'escrow card copy real')

# ── 7. return handler: verify the Flutterwave redirect and settle ──
rep("""renderAcct();
R();stays();rv();route();
if(window.LWboot)try{LWboot()}catch(e){}""",
    """renderAcct();
R();stays();rv();route();
/* Flutterwave return: /payment-return?status=…&tx_ref=…&transaction_id=… */
(function(){try{const q=new URLSearchParams(location.search),ref=q.get('tx_ref');if(!ref)return;const tid=q.get('transaction_id')||undefined;history.replaceState(null,'',location.pathname);
const b=BK.find(x=>x.pay&&x.pay.ref===ref),done=ok=>{if(b){b.pay.state=ok?'success':'failed';if(ok){b.escrow='HELD';applyPaid(b)}saveBK()}pay.busy=0;D.stage=0};
(async()=>{if(!b){location.hash='#';toast('We could not match this payment to a booking — check My Trip.');return}if(!(typeof LWAPI!=='undefined'&&LWAPI.tok())){done(false);location.hash='#/trip/'+b.id;toast('Sign in with the same account to finish confirming this payment.');return}
try{const r=await LWAPI.send('/api/payments/confirm','POST',{tx_ref:ref,transaction_id:tid});
if(r&&r.paid){done(true);location.hash='#/confirmation/'+b.id;toast('Payment confirmed — your booking is complete.')}
else{done(false);location.hash='#/trip/'+b.id;toast('Payment not completed — nothing was charged for this attempt.')}}
catch(e){done(false);location.hash='#/trip/'+b.id;toast('We could not verify the payment yet — My Trip updates automatically once it clears.')}})()}catch(e){}})();
if(window.LWboot)try{LWboot()}catch(e){}""",
    'payment-return verify handler')

open(P, 'w').write(s)
print(f'{n} frontend patches applied')
