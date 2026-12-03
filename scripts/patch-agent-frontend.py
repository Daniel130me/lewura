#!/usr/bin/env python3
"""Agent programme frontend patches — index.html + adapter.js (served copies).

Every patch asserts its anchor; the script fails loudly rather than silently
producing a broken client. Run: python3 scripts/patch-agent-frontend.py
"""
import sys

IDX = '/home/z/my-project/frontend/public/index.html'
ADP = '/home/z/my-project/frontend/public/adapter.js'


def patch(path, pairs):
    s = open(path).read()
    for old, new in pairs:
        assert old in s, f'{path}: anchor missing:\n---\n{old[:200]}\n---'
        assert s.count(old) == 1, f'{path}: anchor not unique: {old[:120]}'
        s = s.replace(old, new, 1)
    open(path, 'w').write(s)
    print(f'{path}: {len(pairs)} patches applied')


# ── index.html ─────────────────────────────────────────────────────────────
ip = []

# 1) AGCODE global (referral code from the URL, persisted like the prototype persists FL)
ip.append((
    "let BK=[],bkErr=0,bcur='',tab='ov';D.sd={};D.sim='ok';D.stage=0;",
    "let BK=[],bkErr=0,bcur='',tab='ov';D.sd={};D.sim='ok';D.stage=0;let AGCODE='';try{AGCODE=localStorage.getItem('lw_agent')||''}catch(e){}",
))

# 2) route(): capture ?agent= and track the visit on stay pages + register #/agent
ip.append((
    "if(m=h.match(/^#\\/stay\\/(\\d+)/)){if(!S[+m[1]]){location.hash='#';return}",
    "if(m=h.match(/^#\\/stay\\/(\\d+)/)){if(!S[+m[1]]){location.hash='#';return}const aq=h.split('?')[1]||'';const am2=aq.match(/agent=([A-Za-z0-9-]{4,16})/);if(am2){AGCODE=am2[1];try{localStorage.setItem('lw_agent',AGCODE)}catch(e){}if(typeof LWsync!=='undefined'&&LWsync.trackAgent)LWsync.trackAgent(+m[1])}",
))
ip.append((
    "else if(h=='#/wishlist')pg(wishPage());",
    "else if(h=='#/agent')pg(agentPage());else if(h=='#/wishlist')pg(wishPage());",
))

# 3) menu: Become an Agent entry before Become a Provider
ip.append((
    "<button class='mi' data-prov>",
    "<button class='mi' data-go='#/agent'>${ic('users',20)}<span>Become an Agent<small>Promote stays you love and earn</small></span></button><button class='mi' data-prov>",
))

# 4) stay(): referral chip when opened through an agent link
ip.append((
    "function stay(){const i=D.i;if(!pub(i)&&!reviewable(i))return nopub(i);return(pub(i)?'':`<p class='simb'>${ST[lx(i).vs][0]}: this property cannot be booked yet.</p>`)+stay1()}",
    "function stay(){const i=D.i;if(!pub(i)&&!reviewable(i))return nopub(i);const ag=AGCODE?`<div class='chip cok' style='margin:0 0 10px'>${ic('users',12)} Referred by agent ${esc(AGCODE)}</div>`:'';return ag+(pub(i)?'':`<p class='simb'>${ST[lx(i).vs][0]}: this property cannot be booked yet.</p>`)+stay1()}",
))

# 5) pay(): carry the agent code on the booking object
ip.append((
    "guest:{n:R.name,ph:R.phone,em:R.email},pay:{state:'initiated',tries:((b.pay||{}).tries||0)+1}});",
    "guest:{n:R.name,ph:R.phone,em:R.email},agent:AGCODE||b.agent||'',pay:{state:'initiated',tries:((b.pay||{}).tries||0)+1}});",
))

# 6) settle(): report the paid booking to the backend (attribution + commission split)
ip.append((
    "function settle(b,o){b.pay.state=o=='ok'?'success':o=='pending'?'pending':'failed';if(o=='ok')applyPaid(b);",
    "function settle(b,o){b.pay.state=o=='ok'?'success':o=='pending'?'pending':'failed';if(o=='ok'){applyPaid(b);try{if(typeof LWsync!=='undefined'&&LWsync.reportBooking)LWsync.reportBooking(b)}catch(e){}}",
))

# 7) wizard: remove the per-listing agent commission entirely
ip.append((
    ",comm:{on:false,amt:''},disc:'none'",
    ",disc:'none'",
))
ip.append((
    "if(st=='price'){const wkOn=d.wk.on,cmOn=d.comm.on;const amt=",
    "if(st=='price'){const wkOn=d.wk.on;const amt=",
))
ip.append((
    "<div class='wzrow'><b>Agent commission</b><button type='button' class='tgl ${cmOn?'on':''}' data-wzt='comm' aria-label='Toggle agent commission'></button></div>${cmOn?`<div class='wzrow' style='display:grid;gap:6px'><label class='f' style='margin:0'>Commission (₦)<span class='wzamt'><input id='wz_comm' type='number' min='0' step='1000' placeholder='e.g. 25000' value='${d.comm.amt}'><span class='pct' id='wz_cmp'>${amt(d.comm.amt,+d.base,false)}</span></span></label><small class='mut'>Allow agents to get a commission when they bring a customer for your apartment.</small></div>`:''}",
    "<small class='mut'>Agents earn from the platform commission on every confirmed booking — nothing is deducted from your nightly price.</small>",
))
ip.append((
    "const wk=$('#wz_wk'),cm=$('#wz_comm');if(wk){const v=+wk.value||0;const p=$('#wz_wkp');if(p)p.textContent=base>0&&v?Math.round((v/base-1)*100)+'%':'10%'}if(cm){const v=+cm.value||0;const p=$('#wz_cmp');if(p)p.textContent=base>0&&v?Math.round(v/base*100)+'%':'10%'}}",
    "const wk=$('#wz_wk');if(wk){const v=+wk.value||0;const p=$('#wz_wkp');if(p)p.textContent=base>0&&v?Math.round((v/base-1)*100)+'%':'10%'}}",
))
ip.append((
    "if(st=='price'){d.base=gv('wz_base');d.caution=gv('wz_caution');if(d.wk.on)d.wk.amt=gv('wz_wk');if(d.comm.on)d.comm.amt=gv('wz_comm')}",
    "if(st=='price'){d.base=gv('wz_base');d.caution=gv('wz_caution');if(d.wk.on)d.wk.amt=gv('wz_wk')}",
))
ip.append((
    "if(d.comm.on&&!(+d.comm.amt>0)){dot('wz_comm','Enter the commission amount');return'Enter an agent commission amount.'}",
    "",
))
ip.append((
    "wk:{on:d.wk.on,amt:+d.wk.amt||0},comm:{on:d.comm.on,amt:+d.comm.amt||0},",
    "wk:{on:d.wk.on,amt:+d.wk.amt||0},",
))
ip.append((
    "if(k=='comm'){WZ.data.comm.on=!WZ.data.comm.on}",
    "",
))
ip.append((
    "if(t.id=='wz_comm'){wzPct();return}",
    "",
))

# 8) ADM state + admin console tabs
ip.append((
    "ADM={f:'pending'}",
    "ADM={f:'pending',tab:'review',settings:null,settingsLoaded:0,agents:null,agentsLoaded:0}",
))
patch(IDX, ip)
print('index.html patched')
