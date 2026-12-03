#!/usr/bin/env python3
"""Agent programme frontend patches, part 2: agent page, admin tabs, handlers."""
IDX = '/home/z/my-project/frontend/public/index.html'


def patch(path, pairs):
    s = open(path).read()
    for old, new in pairs:
        assert old in s, f'{path}: anchor missing:\n---\n{old[:200]}\n---'
        assert s.count(old) == 1, f'{path}: anchor not unique: {old[:120]}'
        s = s.replace(old, new, 1)
    open(path, 'w').write(s)
    print(f'{path}: {len(pairs)} patches applied')


AGENT_JS = r"""
/* ---- agent programme ---- */
let AGMD={me:null,stats:null,listings:[],earnings:[],loaded:0,loading:0};
function loadAgentData(force){if(AGMD.loading||(AGMD.loaded&&!force))return;if(typeof LWAPI==='undefined'||!LWAPI.tok())return;AGMD.loading=1;Promise.all([LWAPI.get('/api/agents/me').catch(()=>({profile:null})),LWAPI.get('/api/agents/listings').catch(()=>({items:[]})),LWAPI.get('/api/agents/earnings').catch(()=>({items:[],stats:null}))]).then(d=>{AGMD.me=d[0].profile;AGMD.stats=d[0].stats||null;AGMD.listings=(d[1].items||[]);AGMD.earnings=(d[2].items||[]);AGMD.eStats=d[2].stats||null;AGMD.loaded=1;AGMD.loading=0;rr()}).catch(()=>{AGMD.loading=0})}
function agentMarketing(cta){return`<div class='pv'><section class='w'><div class='pvg rv'><div><span class='eyb'>PARTNER WITH LEWURA</span><h2>Promote stays you love. Earn on every booking.</h2><p>Lewura agents pick the properties they believe in, share their personal link, and earn a commission on every completed payment made through it — social media, community groups, clients and friends.</p><p class='tg'>You bring the guest. The platform takes care of the rest.</p><div class='cta2'>${cta}<a class='btn line' href='#how'>Explore How It Works</a></div><div class='pvb'>${[['users','Choose properties to promote','Browse verified, live listings and pick the ones you want to champion.'],['sparkles','Share your own link','Every property you promote gets a personal referral link — copy and share it anywhere.'],['cal','Earn on completed stays','When a guest pays through your link, your commission is credited automatically.'],['shield','Transparent reporting','Your dashboard shows clicks, bookings and earnings for every property.']].map(([i,t,d])=>`<div>${ic(i,22)}<b>${t}</b><span>${d}</span></div>`).join('')}</div><div class='pvw'>${['Influencers and content creators','Community leaders and residers','Travel planners and concierges','Anyone with an audience visiting Lagos'].map(x=>`<span>${x}</span>`).join('')}</div></div></div><div class='pvc'><b>How the commission works</b><p class='mut sm'>Admin sets one platform commission and one agent share platform-wide. The agent's commission is paid from the platform's share — it is never added to the guest's price. Example: on a ₦1,000,000 payment with a 30% platform commission and a 10% agent share, the agent earns ₦100,000 and the platform keeps ₦200,000.</p></div></section></div>`}
function agLink(i){if(!AGMD.me)return'';return location.origin+'/#/stay/'+i+'?agent='+AGMD.me.code}
function agentPage(){PT='Agent programme';loadAgentData();const signed=AS.sess&&AS.sess.user;if(!AGMD.loaded){return agentMarketing(signed?`<button class='btn' disabled>Loading…</button>`:`<button class='btn' data-auth='login'>Sign in to become an agent</button>`)}
if(!signed)return agentMarketing(`<button class='btn' data-auth='login'>Sign in to become an agent</button>`);
if(!AGMD.me)return agentMarketing(`<button class='btn' data-ag>Activate agent account</button>`);
const me=AGMD.me,st=AGMD.stats||{listings:0,clicks:0,bookingsDriven:0,earnedKobo:0,paidOutKobo:0,lifetimeKobo:0};
if(me.status=='SUSPENDED')return`<section class='w'><h1 class='h1s'>Agent programme</h1><div class='bx2 errb' style='margin-top:12px'><b>Agent account suspended</b><span class='mut sm'>Contact the Lewura team. Your links are paused and new bookings are not credited while suspended.</span></div></section>`;
return`<section class='w'><h1 class='h1s'>Agent dashboard</h1><div class='bx2' style='margin-top:12px'><div class='r'><div><b>${esc(me.name||'Agent')}</b><br><span class='mut sm'>Your agent code</span> <span class='chip cnu'>${esc(me.code)}</span></div><span class='chip cok'>${ic('check',12)} Active</span></div><div class='kv' style='margin-top:10px'><span>Properties promoted</span><b>${st.listings}</b><span>Link clicks</span><b>${st.clicks}</b><span>Bookings credited</span><b>${st.bookingsDriven}</b><span>Lifetime earnings</span><b>${mon(st.lifetimeKobo)}</b><span>Awaiting payout</span><b>${mon(st.earnedKobo)}</b><span>Paid out</span><b>${mon(st.paidOutKobo)}</b></div><p class='mut sm'>Commission percentages are set platform-wide by the admin and are paid from the platform share — the guest price never changes. Your code rides along on every link you share; the credit is automatic.</p></div><h2 class='trh'>Properties you promote</h2>${AGMD.listings.length?AGMD.listings.map(l=>{const i=typeof LWindexOf==='function'?LWindexOf(l.listingId):null;const link=i!=null?agLink(i):'';return`<article class='bx2'><div class='r'><div><b>${esc(l.title)}</b><br><span class='mut sm'>${esc(l.city)} · ${mon(l.pricePerNight)} / night</span></div><span class='chip ${l.listingStatus=='ACTIVE'?'cok':'cwt'}'>${l.listingStatus=='ACTIVE'?'Live':'Not live'}</span></div>${link?`<div class='r' style='margin-top:8px'><input readonly value='${esc(link)}' style='flex:1;min-width:0' onclick='this.select()'><button class='btn sm2' data-agcopy='${esc(link)}'>Copy link</button></div>`:`<p class='mut sm'>Listing reference not linked in this browser yet.</p>`}<div class='kv' style='margin-top:8px'><span>Clicks</span><b>${l.clicks}</b><span>Bookings</span><b>${l.bookings}</b><span>Earned</span><b>${mon(l.earnedKobo)}</b></div><div style='margin-top:8px'><button class='btn ghost sm2' data-agdel='${esc(l.listingId)}'>Stop promoting</button></div></article>`}).join(''):`<div class='bx2'><b>No properties yet</b><span class='mut sm'>Choose verified listings to promote — each one gets its own referral link.</span></div>`}<div class='rowb' style='margin:12px 0'><button class='btn' data-agadd>${ic('users',18)} Add a property to promote</button></div><h2 class='trh'>Earnings</h2>${AGMD.earnings.length?`<div class='bx2'>${AGMD.earnings.map(e=>`<div class='r'><span><b>${mon(e.amountKobo)}</b> · ${esc(e.bookingCode)}<br><span class='mut sm'>${esc(e.listing||'Booking')} · ${new Date(e.createdAt).toLocaleDateString()}</span></span><span class='chip ${e.status=='PAID_OUT'?'cnu':'cwt'}'>${e.status=='PAID_OUT'?'Paid out':'Awaiting payout'}</span></div>`).join('')}<p class='mut sm'>Payouts are sent by the Lewura team and marked paid on your account.</p></div>`:`<div class='bx2'><b>No earnings yet</b><span class='mut sm'>Share your links — you earn when a guest completes payment through one.</span></div>`}</section>`}
function agentPicker(){if(!AGMD.me)return;const mine={};AGMD.listings.forEach(l=>{const i=typeof LWindexOf==='function'?LWindexOf(l.listingId):null;if(i!=null)mine[i]=1});const cands=S.map((s,i)=>i).filter(i=>pub(i)&&!mine[i]);$('#md').innerHTML=`<button class='x' aria-label='Close'>✕</button><h2>Choose a property to promote</h2><p class='mut sm'>Only verified, live listings are eligible. Pick as many as you like — each gets its own referral link.</p>${cands.length?cands.map(i=>`<div class='wl' data-agpick='${i}'><b>${esc(S[i][0])}</b><br><span class='mut sm'>${esc(S[i][1])} · ${mon(S[i][5])} / night</span></div>`).join(''):`<p class='mut' style='margin-top:8px'>No eligible properties right now.</p>`}`;$('#ov').classList.add('on')}
/* admin: commission settings + agent management */
function loadSettings(force){if(ADM.settingsLoaded&&!force)return;if(typeof LWAPI==='undefined'||!LWAPI.tok()){ADM.settingsLoaded=1;return}LWAPI.get('/api/admin/settings').then(d=>{ADM.settings=d;ADM.settingsLoaded=1;rr()}).catch(()=>{ADM.settingsLoaded=1;ADM.settings=null;rr()})}
function loadAgents(force){if(ADM.agentsLoaded&&!force)return;if(typeof LWAPI==='undefined'||!LWAPI.tok()){ADM.agentsLoaded=1;return}LWAPI.get('/api/admin/agents').then(d=>{ADM.agents=d.items||[];ADM.agentsLoaded=1;rr()}).catch(()=>{ADM.agentsLoaded=1;ADM.agents=[];rr()})}
function commissionAdminPage(){PT='Admin';loadSettings();const s=ADM.settings,base=1000000,gross=s?Math.round(base*s.platformCommissionPct/100):0,ag=s?Math.round(base*s.agentCommissionPct/100):0;return`<p class='simb'>These percentages apply platform-wide to every stay payment. The agent share is paid out of the platform commission — it is never added to the guest's price.</p>${s?`<div class='bx2'><h2>Current split</h2><div class='kv'><span>Platform commission</span><b>${s.platformCommissionPct}%</b><span>Agent share</span><b>${s.agentCommissionPct}%</b><span>Platform keeps (no agent)</span><b>${s.platformCommissionPct-s.agentCommissionPct}%</b></div><p class='mut sm'>On a ${mon(base)} payment: platform gross ${mon(gross)}, agent earns ${mon(ag)}, platform nets ${mon(gross-ag)}, host receives ${mon(base-gross)}.</p><p class='mut sm'>Changes apply to future payments only — each booking snapshots the percentages at payment time.</p></div>`:`<p class='mut'>Settings unavailable.</p>`}<div class='bx2'><h2>Set percentages</h2><label class='f'>Platform commission (% of each payment)<input id='ad_plat' type='number' min='0' max='60' step='1' value='${s?s.platformCommissionPct:30}'><em></em></label><label class='f'>Agent share (% of each payment, paid from the platform commission)<input id='ad_ag' type='number' min='0' max='60' step='1' value='${s?s.agentCommissionPct:10}'><em></em></label><div><button class='btn' data-aset>Save commission settings</button></div></div>`}
function agentsAdminPage(){PT='Admin';loadAgents();const rows=ADM.agents||[];return`<p class='simb'>Everyone who activated an agent account. Suspension pauses attribution and hides the agent's links; their history is kept.</p>${rows.length?rows.map(a=>`<article class='bx2'><div class='r'><div><b>${esc(a.name)}</b><br><span class='mut sm'>${esc(a.email)} · joined ${new Date(a.createdAt).toLocaleDateString()}</span></div><span class='chip ${a.status=='ACTIVE'?'cok':'cwt'}'>${a.status=='ACTIVE'?'Active':'Suspended'}</span></div><div class='kv' style='margin-top:8px'><span>Code</span><b>${esc(a.code)}</b><span>Properties</span><b>${a.listings}</b><span>Link clicks</span><b>${a.clicks}</b><span>Bookings credited</span><b>${a.bookingsDriven}</b><span>Lifetime earnings</span><b>${mon(a.lifetimeKobo)}</b></div><div class='rowb' style='margin-top:8px'>${a.status=='ACTIVE'?`<button class='btn ghost sm2' data-asusp='${esc(a.id)}'>Suspend agent</button>`:`<button class='btn sm2' data-aact='${esc(a.id)}'>Reactivate agent</button>`}${a.lifetimeKobo>0?`<button class='btn ghost sm2' data-apay='${esc(a.id)}'>Record payout</button>`:''}</div></article>`).join(''):`<div class='bx2'><b>No agents yet</b><span class='mut sm'>Agents appear here when they activate the agent programme.</span></div>`}`}
"""

ip = [
    # insert agent/admin JS before the admin console section
    ("/* admin console */", AGENT_JS + "\n/* admin console */"),
    # rename old adminPage → admReviewPage
    ("function adminPage(){PT='Admin';const u=AS.sess&&AS.sess.user,ok=!authOn()||(u&&u.app_metadata&&u.app_metadata.role=='admin');",
     "function admReviewPage(){const u=AS.sess&&AS.sess.user,ok=!authOn()||(u&&u.app_metadata&&u.app_metadata.role=='admin');"),
    # new dispatching adminPage right before the renamed body
    ("function admReviewPage(){const u=AS.sess",
     "function adminPage(){PT='Admin';const u=AS.sess&&AS.sess.user,ok=!authOn()||(u&&u.app_metadata&&u.app_metadata.role=='admin');if(!ok)return`<h1 class='h1s'>Admin</h1><div class='bx2 errb' style='margin-top:12px'><b>Admin access required</b><span class='mut sm'>Sign in with an administrator account. Access must also be enforced by the back end.</span></div>`;const tab=ADM.tab||'review';return`<h1 class='h1s'>Admin</h1><div class='tabs' style='margin-bottom:10px'>${[['review','Listing review'],['commission','Commission'],['agents','Agents']].map(([k,l])=>`<button class='tabb ${tab==k?'on':''}' data-at='${k}'>${l}</button>`).join('')}</div>${tab=='commission'?commissionAdminPage():tab=='agents'?agentsAdminPage():admReviewPage()}`}\nfunction admReviewPage(){const u=AS.sess"),
    # click handlers
    ("if(c('#pz')){const t=$('#mt'),p=t.classList.toggle('paused');$('#pz').innerHTML=ic(p?'play':'pause',16)+(p?' Play':' Pause');return 1}return 0}",
     """if(x=c('[data-at]')){ADM.tab=x.dataset.at;rr();return 1}
if(c('[data-aset]')){const p=+gv('ad_plat'),a=+gv('ad_ag');if(!(p>=0&&p<=60)||!(a>=0&&a<=60)){toast('Enter percentages between 0 and 60');return 1}if(a>p){toast('Agent commission cannot exceed the platform commission');return 1}LWAPI.send('/api/admin/settings','PUT',{platformCommissionPct:Math.round(p),agentCommissionPct:Math.round(a)}).then(d=>{ADM.settings=d;ADM.settingsLoaded=1;toast('Commission settings saved');rr()}).catch(()=>toast('Could not save settings'));return 1}
if(x=c('[data-asusp]')||c('[data-aact]')){const id=x.dataset.asusp||x.dataset.aact;const act=x.dataset.asusp?'suspend':'activate';LWAPI.send('/api/admin/agents/'+encodeURIComponent(id)+'/'+act,'POST').then(()=>{loadAgents(1)}).catch(()=>toast('Action failed'));return 1}
if(x=c('[data-apay]')){ask('Record payout for this agent?','Earnings awaiting payout are marked as paid. Record this only after the money has actually been sent.',()=>{LWAPI.send('/api/admin/agents/'+encodeURIComponent(x.dataset.apay)+'/pay-all','POST').then(()=>{loadAgents(1);toast('Payout recorded')}).catch(()=>toast('Action failed'))});return 1}
if(c('[data-ag]')){LWAPI.send('/api/agents/activate','POST',{}).then(()=>{toast('Agent account activated');loadAgentData(1)}).catch(()=>toast('Could not activate the agent account'));return 1}
if(c('[data-agadd]')){agentPicker();return 1}
if(x=c('[data-agpick]')){const i=+x.dataset.agpick;LWAPI.send('/api/agents/listings','POST',{listingId:LWsidOf(i)}).then(()=>{$('#ov').classList.remove('on');toast('Property added — your referral link is ready');loadAgentData(1)}).catch(()=>toast('Could not add that property'));return 1}
if(x=c('[data-agdel]')){const lid=x.dataset.agdel;ask('Stop promoting this property?','Your referral link for it stops working and it disappears from your dashboard.',()=>{LWAPI.send('/api/agents/listings/'+encodeURIComponent(lid),'DELETE').then(()=>{loadAgentData(1);toast('Removed')}).catch(()=>toast('Action failed'))});return 1}
if(x=c('[data-agcopy]')){const url=x.dataset.agcopy;if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(url).then(()=>toast('Link copied')).catch(()=>toast(url))}else toast(url);return 1}
if(c('#pz')){const t=$('#mt'),p=t.classList.toggle('paused');$('#pz').innerHTML=ic(p?'play':'pause',16)+(p?' Play':' Pause');return 1}return 0}"""),
]
patch(IDX, ip)

# ── adapter.js: expose sid helpers + report/track hooks ───────────────────
ADP = '/home/z/my-project/frontend/public/adapter.js'
ap = [
    ("  window.LWAPI = A;\n  window.LWsync = SYNC;",
     """  window.LWAPI = A;
  window.LWsync = SYNC;
  // Index helpers for agent pages (real listing ids ↔ local listing indices).
  window.LWsidOf = sidOf;
  window.LWindexOf = indexOfLsid;
  /** Report a completed prototype-flow booking: records a real Booking +
      Payment and credits the agent commission split server-side. */
  SYNC.reportBooking = function (b) {
    if (!A.tok() || !b || !b.q) return;
    try {
      A.send('/api/bookings/record', 'POST', {
        id: b.id,
        listingSid: sidOf(b.stay),
        checkIn: b.ci,
        checkOut: b.co,
        guests: b.g,
        q: b.q,
        agentCode: (b.agent || '').toUpperCase() || '',
        payRef: (b.pay && b.pay.ref) || '',
      }).catch(function () {});
    } catch (e) { /* fail-open */ }
  };
  /** Fire-and-forget click attribution when a listing opens via ?agent=CODE. */
  SYNC.trackAgent = function (i) {
    var code = '';
    try { code = (localStorage.getItem('lw_agent') || '').toUpperCase(); } catch (e) {}
    if (!code) return;
    try {
      A.send('/api/agents/track', 'POST', { code: code, listingId: sidOf(i) }).catch(function () {});
    } catch (e) { /* fail-open */ }
  };"""),
]
patch(ADP, ap)
print('patch 2 complete')
