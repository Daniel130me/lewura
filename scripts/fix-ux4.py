"""Four fixes: agent marketing page removal, provisional note, ₦0 hardening, verification pin display."""
P = '/home/z/my-project/frontend/public/index.html'
s = open(P).read()
n = 0

def rep(old, new, why, count=1):
    global s, n
    assert s.count(old) == count, f'anchor x{s.count(old)} (want {count}): {why}'
    s = s.replace(old, new, count)
    n += 1
    print('ok:', why)

# ── 1. harden nts (empty dates -> NaN -> possible ₦0/NaN totals) ──────────
rep("nts=(a,b)=>Math.max(0,Math.round((new Date(b)-new Date(a))/864e5))",
    "nts=(a,b)=>Math.max(0,Math.round((new Date(b)-new Date(a))/864e5))||0",
    'nts returns 0 for empty/invalid dates')

# ── 2. remove the blue agent marketing page + commission explainer ───────
a = s.find("function agentMarketing(cta){")
assert a != -1
b = s.find('\n', a)
assert b != -1 and 900 < b - a < 4000
s = s[:a] + s[b + 1:]
n += 1
print('ok: agentMarketing deleted')

rep("function agentPage(){PT='Agent programme';loadAgentData();const signed=AS.sess&&AS.sess.user;if(!AGMD.loaded){return agentMarketing(signed?`<button class='btn' disabled>Loading…</button>`:`<button class='btn' data-auth='login'>Sign in to become an agent</button>`)}\nif(!signed)return agentMarketing(`<button class='btn' data-auth='login'>Sign in to become an agent</button>`);\nif(!AGMD.me)return agentMarketing(`<button class='btn' data-ag>Activate agent account</button>`);",
    """function agentGate(cta){return`<div class='w' style='max-width:620px;margin:0 auto;padding:36px 5vw'><h1 class='h1s'>Agent dashboard</h1><p class='mut' style='margin:8px 0 14px'>Activate the agent programme to promote verified stays with your own referral link and to track clicks, bookings and earnings.</p><div class='bx2'><div style='display:flex;gap:12px;align-items:center'>${ic('shield',20)}<b>Identity verification required</b></div><p class='mut sm' style='margin-top:8px'>Agents must complete the Tier 2 identity check before promoting a property. Your referral links and earnings live here once you are active.</p></div><div style='margin-top:14px'>${cta}</div></div>`}
function agentPage(){PT='Agent programme';loadAgentData();const signed=AS.sess&&AS.sess.user;if(!AGMD.loaded){return agentGate(signed?`<button class='btn' disabled>Loading…</button>`:`<button class='btn' data-auth='login'>Sign in to become an agent</button>`)}
if(!signed)return agentGate(`<button class='btn' data-auth='login'>Sign in to become an agent</button>`);
if(!AGMD.me)return agentGate(`<button class='btn' data-ag>Activate agent account</button>`);""",
    'agentGate replaces the marketing page (dashboard kept)')

# ── 3. provisional placeholder note + stale 'incl. fees' ─────────────────
rep("+`<p class='mut sm'>Provisional: deposit and cancellation policies are configurable placeholders, not final.</p>`}",
    "}",
    'provisional note removed from qlines')
rep("R('Caution fee (security deposit)',mon(q.dep),'Refundable, held separately. Release terms provisional')",
    "R('Caution fee (security deposit)',mon(q.dep),'Refundable, held separately')",
    'deposit caption trimmed')
rep("${mon(q.nr)} total · incl. fees${q.dep?' + refundable deposit':''}",
    "${mon(q.nr)} total${q.dep?' + refundable deposit':''}",
    'stale incl.-fees removed from card tooltip')

# ── 4. verification pin shown for copy + type ────────────────────────────
rep("""else if(s=='verify')h=`<h2 class='aht'>Enter your code</h2><p class='mut sm'>We sent a code to <b>${esc(mask(A.dest))}</b>.${em?' You can also use the link in that email.':''}</p>""",
    """else if(s=='verify')h=`<h2 class='aht'>Enter your code</h2><p class='mut sm'>We sent a code to <b>${esc(mask(A.dest))}</b>.${em?' You can also use the link in that email.':''}</p>${em&&A.devCode?`<div class='bx2' style='margin:10px 0'><div style='display:flex;gap:12px;align-items:center'>${ic('shield',20)}<b>Email isn't connected yet</b></div><p class='mut sm' style='margin-top:6px'>Email delivery has not been set up, so here is your verification code. Copy it and type it below.</p><div style='display:flex;gap:12px;align-items:center;margin-top:8px'><span id='devcode' style='font-size:26px;font-weight:800;letter-spacing:8px'>${esc(A.devCode)}</span><button type='button' class='btn ghost sm2' data-copydev>Copy code</button></div></div>`:''}""",
    'verify step shows the pin when email is unconfigured')

rep("if(r.ok){A.step='verify';A.dest=e;A.unv=0;startCd();authRender();return}return aerr(emsg(r,'signup'))}",
    "if(r.ok){A.devCode=String((r.data&&r.data.code)||'');A.step='verify';A.dest=e;A.unv=0;startCd();authRender();return}return aerr(emsg(r,'signup'))",
    'signup stores the returned pin')

rep("""A.busy=0;if(r.ok){startCd();authRender();toast('A new code was sent.')}else aerr(emsg(r))}""",
    """A.busy=0;if(r.ok){if(r.data&&r.data.code)A.devCode=String(r.data.code);startCd();authRender();toast('A new code was sent.')}else aerr(emsg(r))}""",
    'resend stores the returned pin')

rep("if(x=c('[data-chat]')){chatOpenThread(x.dataset.chat);return 1}",
    "if(x=c('[data-copydev]')){const v=($('#devcode')||{textContent:''}).textContent;if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(v).then(()=>toast('Code copied')).catch(()=>toast(v))}else toast(v);return 1}\nif(x=c('[data-chat]')){chatOpenThread(x.dataset.chat);return 1}",
    'copy-code click handler')

open(P, 'w').write(s)
print(f'{n} patches applied')
