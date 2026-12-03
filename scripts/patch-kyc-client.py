#!/usr/bin/env python3
"""Client patch 1: KYC (Tier 2) state, modal, gates, profile sections, bank approval flow,
agent own-link handling, admin Verification/Bank tabs."""
import re

P = '/home/z/my-project/frontend/public/index.html'
s = open(P).read()
cnt = lambda a: s.count(a)

# ── A. KYC state + functions block (inserted before agentPicker) ─────────────
anchor = "function agentPicker(){"
assert cnt(anchor) == 1
block = r"""/* ── KYC (identity verification, Tier 2) ──────────────────────────────────
   Tier 1 = signed up, no identity check. Tier 2 = an approved identity
   document (NIN / driver's licence / international passport / voter's card).
   Gated actions: host listing submission, agent promotion, guest payment and
   payout bank details. Everything else stays free to use. */
let KYC={loaded:0,tier:0,status:'NONE',identity:null,pending:null,bank:null,pendingBank:null};
function loadKYC(force){if(typeof LWAPI==='undefined'||!LWAPI.tok()){KYC.loaded=0;return Promise.resolve()}if(KYC.loaded&&!force)return Promise.resolve();return LWAPI.get('/api/kyc/me').then(function(d){KYC.loaded=1;KYC.tier=d.tier||1;KYC.status=d.status||'NONE';KYC.identity=d.identity||null;KYC.pending=d.pending||null;KYC.bank=d.bank||null;KYC.pendingBank=d.pendingBank||null;try{rr()}catch(e){}}).catch(function(){KYC.loaded=1})}
/* Gate helper: returns true when the action must stop (modal opened). */
function kycBlock(reason){if(!KYC.loaded){loadKYC();if(!KYC.loaded)return false}if(KYC.tier>=2)return false;openKyc(reason);return true}
function openKyc(reason){KYC.gate=reason||'';loadKYC().then(function(){kycRender()});if(!KYC.loaded)kycRender()}
function kycRender(){const g=KYC.gate,why=g?{'host-list':'Hosts must verify their identity before a listing can be submitted for review.','agent':'Agents must verify their identity before promoting a property.','pay':'Guests must verify their identity (Tier 2) before paying for a stay.','bank':'Verify your identity (Tier 2) before submitting payout bank details.'}[g]||'':'';let body='';
if(KYC.loaded&&KYC.tier>=2){const i=KYC.identity;body=`<div class='bx2'><div class='r'><span><b>Identity verified</b><br><span class='mut sm'>${i?esc(i.docType||'')+' · ••••'+esc(i.docLast4||'')+' · '+esc(i.legalName||''):''}</span></span><span class='chip cok'>${ic('check',12)} Tier 2</span></div><p class='mut sm' style='margin-top:8px'>To change this identity, submit a new document below — the change goes live once an admin approves it.</p></div>`}
else if(KYC.loaded&&KYC.pending){const p=KYC.pending,st=p.status;let stTx,stChip;
if(st=='API_MISMATCH'){stTx='The identity API reported a mismatch for this document. Check the number and name, then submit again.';stChip=`<span class='chip' style='background:#fee2e2;color:#b91c1c'>Mismatch</span>`}
else if(st=='MANUAL_REVIEW'){stTx='Our team is verifying this document manually. '+(p.documentRequested?'Please upload a copy of the document below.':'You may be asked to upload a copy of the document.');stChip=`<span class='chip cwt'>Manual review</span>`}
else{stTx='The identity API matched your record. An admin will approve it shortly.';stChip=`<span class='chip cwt'>Awaiting approval</span>`}
body=`<div class='bx2'><div class='r'><span><b>${esc(p.docTypeLabel||p.docType)} ••••${esc(p.docLast4||'')}</b><br><span class='mut sm'>Submitted ${new Date(p.createdAt).toLocaleDateString()} · ${esc(p.legalName||'')}</span></span>${stChip}</div><p class='mut sm' style='margin-top:8px'>${stTx}${p.reviewerNote?'<br><b>Note:</b> '+esc(p.reviewerNote):''}</p>${p.documentRequested&&st=='MANUAL_REVIEW'?`<label class='f'>Upload a copy of the document (photo or PDF)<input type='file' id='ky_doc' accept='image/*,.pdf'></label>`:''}</div>`}
else{body=`<form id='kyf' novalidate><label class='f'>Document type *<select id='ky_t'>${[['','Select a document'],['NIN','National Identification Number (NIN)'],['DRIVERS_LICENSE',"Driver's License"],['INTERNATIONAL_PASSPORT','International Passport'],['VOTERS_CARD',"Voter's Card"]].map(([v,t])=>`<option value='${v}'>${t}</option>`).join('')}</select><em></em></label><label class='f'>Document number *<input id='ky_n' autocomplete='off'><em></em></label><label class='f'>Full legal name (as on the document) *<input id='ky_m' autocomplete='name'><em></em></label><label class='f'>Date of birth (optional)<input id='ky_d' type='date'></label><p class='mut sm'>We verify your details against the identity registry (primary path). When it cannot verify automatically, our team reviews your submission manually — we may ask for a copy of the document. The raw number is never stored; only a salted hash and the last 4 digits stay on record.</p><button class='btn' style='width:100%;margin-top:12px'>Submit for verification</button></form>`}
$('#md').innerHTML=`<button class='x' aria-label='Close'>✕</button><span class='chip cwt'>Identity verification</span><h2 style='margin:8px 0 2px'>Tier 2 — verify your identity</h2>${why?`<p class='simb' style='margin:0'>${why}</p>`:''}<p class='mut sm' style='margin:8px 0 2px'>Tier 1 members can browse, wishlist and everything else — verification is only needed to ${'list a property, promote one as an agent, pay for a stay or save payout bank details'}.</p>${body}<div style='margin-top:10px'><button class='btn ghost sm2' data-close>Close</button></div>`;$('#ov').classList.add('on')}
function kycSubmit(){const t=gv('ky_t'),n=gv('ky_n').trim(),m=gv('ky_m').trim(),d=gv('ky_d');let bad=0;[['ky_t',!t],['ky_n',!n],['ky_m',m.length<3]].forEach(([id,isBad])=>{const l=$('#'+id).closest('.f');if(isBad){l.classList.add('bad');bad++}else l.classList.remove('bad')});if(bad)return;const btn=$('#kyf button');btn.disabled=true;btn.textContent='Verifying…';LWAPI.send('/api/kyc/identity','POST',{docType:t,docNumber:n,legalName:m,dob:d||undefined}).then(function(r){KYC.loaded=0;toast(r.message||'Submitted');loadKYC().then(kycRender)}).catch(function(e){KYC.loaded=0;loadKYC().then(kycRender);try{const j=JSON.parse(e.message||'{}');toast(j.message||'Could not submit — check the details and try again.')}catch(_){toast('Could not submit — check the details and try again.')}})}
document.addEventListener('change',function(e){if(e.target&&e.target.id=='ky_doc'){const f=e.target.files&&e.target.files[0];if(!f)return;const p=KYC.pending;if(!p)return;LWAPI.send('/api/kyc/identity/'+encodeURIComponent(p.id)+'/document','POST',{fileName:f.name}).then(function(r){KYC.loaded=0;toast(r.message||'Document copy attached');loadKYC().then(kycRender)}).catch(function(){toast('Could not attach the document copy')})}});
/* Agent: remember our own referral code so self-referrals can be flagged. */
function ownAgentCode(){try{return localStorage.getItem('lw_own_agent')||''}catch(e){return ''}}
function agentInfo(){return `<h2 class='trh'>Identity &amp; payouts</h2><div class='bx2'>${kycBlockHtml()}<p class='mut sm' style='margin-top:8px'>Payouts are sent through Flutterwave to your approved bank account once your identity is verified.</p></div>`}
function kycBlockHtml(){if(!KYC.loaded)return`<span class='mut sm'>Loading verification status…</span>`;if(KYC.tier>=2&&KYC.identity)return`<div class='r'><span><b>Identity verified</b><br><span class='mut sm'>${esc(KYC.identity.docType||'')} ••••${esc(KYC.identity.docLast4||'')} · ${esc(KYC.identity.legalName||'')}</span></span><span class='chip cok'>${ic('check',12)} Tier 2</span></div>`;if(KYC.pending)return`<div class='r'><span><b>Verification pending</b><br><span class='mut sm'>${esc(KYC.pending.docTypeLabel||KYC.pending.docType||'')} ••••${esc(KYC.pending.docLast4||'')} · ${KYC.pending.status=='MANUAL_REVIEW'?'manual review':'awaiting admin approval'}</span></span><span class='chip cwt'>Pending</span></div>`;return`<div class='r'><span><b>Not verified yet (Tier 1)</b><br><span class='mut sm'>You need an approved identity document to promote properties and receive payouts.</span></span><button class='btn sm2' data-kyc>Verify now</button></div>`}
""" + anchor
s = s.replace(anchor, block, 1)

# ── B. loadKYC after login (loadProfile) ──────────────────────────────────────
old = "if(r.ok&&Array.isArray(r.data))AS.profile=r.data[0]||null;try{renderAcct()}catch(e){}}"
assert cnt(old) == 1
s = s.replace(old, old[:-1] + "try{if(typeof LWAPI!=='undefined'&&LWAPI.tok())loadKYC()}catch(e){}}", 1)

# ── C. agent dashboard stores own code ────────────────────────────────────────
old = "AGMD.me=d.profile||null;AGMD.stats=d.stats||null;"
assert cnt(old) == 1
s = s.replace(old, old + "try{if(AGMD.me&&AGMD.me.code)localStorage.setItem('lw_own_agent',AGMD.me.code)}catch(e){}", 1)

# ── D. profile page: tier chip + identity/bank rows ───────────────────────────
old = "${isHost()?` <span class='chip cok'>Host</span>`:''}</div>"
assert cnt(old) == 1
s = s.replace(old, "${isHost()?` <span class='chip cok'>Host</span>`:''}${KYC.loaded&&KYC.tier>=2?' <span class=\\'chip cok\\'>Tier 2</span>':KYC.loaded?' <span class=\\'chip cnu\\'>Tier 1</span>':''}</div>", 1)
old = "${row('nuser','Profile','data-pi=\"profile\"')}"
assert cnt(old) == 1
s = s.replace(old, "${row('shield','Identity verification (Tier 2)','data-kyc')}${row('card','Payout account','data-bank')}" + old, 1)

# ── E. gates: listing submit, pay, agent picker ───────────────────────────────
old = "function lfSubmit(){$$('#lf .f')"
assert cnt(old) == 1
s = s.replace(old, "function lfSubmit(){if(kycBlock('Hosts must verify their identity (Tier 2) before a listing can be submitted for review.'))return;$$('#lf .f')", 1)
old = "function pay(){if(pay.busy)return;"
assert cnt(old) == 1
s = s.replace(old, "function pay(){if(pay.busy)return;if(AGCODE&&AGCODE==ownAgentCode()){toast('You cannot book a stay through your own referral link');return}if(authOn()&&sessOk()&&kycBlock('Guests must verify their identity (Tier 2) before paying for a stay.'))return;", 1)
old = "if(c('[data-agadd]')){agentPicker();return 1}"
assert cnt(old) == 1
s = s.replace(old, "if(c('[data-agadd]')){if(kycBlock('Agents must verify their identity (Tier 2) before promoting a property.'))return 1;agentPicker();return 1}", 1)

# ── F. bank flow: modal rewritten, save posts for approval ────────────────────
old = re.search(r"function bankModal\(\)\{.*$", s, re.M).group(0)
new = """function bankModal(){if(kycBlock('Verify your identity (Tier 2) before submitting payout bank details.'))return;infoM('Payout account',`<form id='bkf' novalidate><label class='f'>Bank name *<input id='bk_b' name='bank' autocomplete='off'><em></em></label><label class='f'>Account number * (10 digits)<input id='bk_n' name='acct' inputmode='numeric' maxlength='10' autocomplete='off'><em></em></label><label class='f'>Account name *<input id='bk_a' name='holder' autocomplete='name'><em></em></label><p class='mut sm'>Payouts are sent via Flutterwave to the approved account. Every add or change is reviewed by an admin before it goes live${KYC.pendingBank?' — your latest submission is <b>awaiting approval</b>.':''}.</p><button class='btn' style='width:100%;margin-top:12px'>Submit for approval</button></form>`)}"""
s = s.replace(old, new, 1)
old = re.search(r"function bankSave\(\)\{.*?\}(?=\n)", s, re.S).group(0)
new = """function bankSave(){const b=gv('bk_b').trim(),n=gv('bk_n').replace(/\\s/g,''),a=gv('bk_a').trim();let bad=0;[['bk_b',!b],['bk_n',!/\\d{10}$/.test(n)],['bk_a',!a]].forEach(([id,isBad])=>{const l=$('#'+id).parentElement;if(isBad){l.classList.add('bad');bad++}else l.classList.remove('bad')});if(bad)return;LWAPI.send('/api/kyc/bank','POST',{bankName:b,accountNumber:n,accountName:a}).then(function(r){try{const all=JSON.parse(localStorage.getItem('lw_bank')||'{}');all[ownerKey()]={bank:b,last4:n.slice(-4),name:a};localStorage.setItem('lw_bank',JSON.stringify(all))}catch(e){}$('#ov').classList.remove('on');KYC.loaded=0;loadKYC();toast(r.message||'Bank details submitted for approval')}).catch(function(e){try{const j=JSON.parse(e.message||'{}');toast(j.message||'Could not submit bank details')}catch(_){toast('Could not submit bank details')}})}"""
s = s.replace(old, new, 1)

# ── G. kyc submit wired into the form listener ────────────────────────────────
old = "if(e.target.id=='bkf')bankSave();"
assert cnt(old) == 1
s = s.replace(old, old + "if(e.target.id=='kyf')kycSubmit();", 1)

# ── H. click handlers: data-kyc, escrow handled in part 2 ─────────────────────
old = "if(c('[data-agadd]')){if(kycBlock('Agents must verify their identity (Tier 2) before promoting a property.'))return 1;agentPicker();return 1}"
assert cnt(old) == 1
s = s.replace(old, "if(c('[data-kyc]')){openKyc();return 1}" + old, 1)

# ── I. admin console: tabs + dispatcher + pages ───────────────────────────────
old = "ADM={f:'pending',tab:'review',settings:null,settingsLoaded:0,agents:null,agentsLoaded:0}"
assert cnt(old) == 1
s = s.replace(old, "ADM={f:'pending',tab:'review',settings:null,settingsLoaded:0,agents:null,agentsLoaded:0,kyc:null,kycLoaded:0,bk:null,bkLoaded:0}", 1)
old = "[['review','Listing review'],['commission','Commission'],['agents','Agents']]"
assert cnt(old) == 1
s = s.replace(old, "[['review','Listing review'],['commission','Commission'],['agents','Agents'],['kyc','Verification'],['bank','Bank accounts']]", 1)
old = "${tab=='commission'?commissionAdminPage():tab=='agents'?agentsAdminPage():admReviewPage()}"
assert cnt(old) == 1
s = s.replace(old, "${tab=='commission'?commissionAdminPage():tab=='agents'?agentsAdminPage():tab=='kyc'?(loadKycAdmin(),kycAdminPage()):tab=='bank'?(loadBankAdmin(),bankAdminPage()):admReviewPage()}", 1)

kyc_admin = r"""
function loadKycAdmin(force){if(ADM.kycLoaded&&!force)return;if(typeof LWAPI==='undefined'||!LWAPI.tok()){ADM.kycLoaded=1;return}LWAPI.get('/api/admin/kyc').then(d=>{ADM.kyc=d.items||[];ADM.kycLoaded=1;rr()}).catch(()=>{ADM.kycLoaded=1;ADM.kyc=[];rr()})}
function loadBankAdmin(force){if(ADM.bkLoaded&&!force)return;if(typeof LWAPI==='undefined'||!LWAPI.tok()){ADM.bkLoaded=1;return}LWAPI.get('/api/admin/bank-accounts').then(d=>{ADM.bk=d.items||[];ADM.bkLoaded=1;rr()}).catch(()=>{ADM.bkLoaded=1;ADM.bk=[];rr()})}
const KYST={PENDING_API:['Pending API check','cwt'],API_MATCHED:['API matched — awaiting approval','cwt'],API_MISMATCH:['API mismatch','cnu'],MANUAL_REVIEW:['Manual review','cwt'],APPROVED:['Approved','cok'],REJECTED:['Rejected','cnu']};
function kycAdminPage(){const its=ADM.kyc||[];return`<p class='simb'>Identity submissions (KYC Tier 2). The identity API result is shown; approve to grant Tier 2, request a document copy for the manual path, or reject with a note. Approving publishes the identity on the user's account.</p>${its.length?its.map(x=>{const st=KYST[x.status]||[x.status,'cnu'];return`<article class='bx2'><div class='r'><div><b>${esc(x.user.name)}</b> <span class='chip cnu'>${esc(x.user.email)}</span><br><span class='mut sm'>${esc(x.docTypeLabel||x.docType)} ••••${esc(x.docLast4||'')} · ${esc(x.legalName||'')} · submitted ${new Date(x.createdAt).toLocaleDateString()}</span></div><span class='chip ${st[1]}'>${st[0]}</span></div>${x.apiResult?`<p class='mut sm' style='margin:6px 0 0'>API: ${esc(String(x.apiResult.details||''))}${x.apiResult.score!=null?` (score ${esc(String(x.apiResult.score))})`:''}</p>`:''}${x.docCopyName?`<p class='mut sm' style='margin:6px 0 0'>Document copy attached: ${esc(x.docCopyName)}</p>`:''}${x.reviewerNote?`<p class='mut sm' style='margin:6px 0 0'>Note: ${esc(x.reviewerNote)}</p>`:''}<div class='rowb' style='margin-top:10px'>${['APPROVED','REJECTED'].includes(x.status)?'':`<button class='btn sm2' data-kyap='${esc(x.id)}'>Approve — grant Tier 2</button><button class='btn ghost sm2' data-kydoc='${esc(x.id)}'>Request document copy</button><button class='btn ghost sm2' data-kyrj='${esc(x.id)}'>Reject</button>`}</div></article>`}).join(''):`<div class='bx2'><b>No submissions yet</b><span class='mut sm'>Identity submissions appear here as users complete Tier 2 verification.</span></div>`}`}
function bankAdminPage(){const its=ADM.bk||[];return`<p class='simb'>Payout bank accounts. Approving publishes the account for Flutterwave payouts; every add or change by a user stays unpublished until approved here.</p>${its.length?its.map(x=>`<article class='bx2'><div class='r'><div><b>${esc(x.accountName)}</b> <span class='chip cnu'>${esc(x.user.email)}</span><br><span class='mut sm'>${esc(x.bankName)} · ${esc(x.accountMasked)} · submitted ${new Date(x.createdAt).toLocaleDateString()}</span></div><span class='chip ${x.status=='APPROVED'?'cok':x.status=='REJECTED'?'cnu':'cwt'}'>${x.status=='APPROVED'?(x.isPublished?'Approved · live':'Approved'):'Pending'}</span></div><div class='rowb' style='margin-top:10px'>${x.status=='PENDING'?`<button class='btn sm2' data-bkap='${esc(x.id)}'>Approve & publish</button><button class='btn ghost sm2' data-bkrj='${esc(x.id)}'>Reject</button>`:''}</div></article>`).join(''):`<div class='bx2'><b>No bank accounts yet</b><span class='mut sm'>Users submit payout accounts after completing Tier 2 verification.</span></div>`}`}"""
anchor2 = "function agentPicker(){"
s = s.replace(anchor2, kyc_admin + "\n" + anchor2, 1)

# admin action handlers
old = "if(c('[data-kyc]')){openKyc();return 1}"
assert cnt(old) == 1
handlers = r"""if(x=c('[data-kyap]')){ask('Approve this identity?','The user becomes Tier 2: they can list, promote, pay and submit payout details.',()=>{LWAPI.send('/api/admin/kyc/'+encodeURIComponent(x.dataset.kyap)+'/approve','POST',{note:''}).then(()=>{loadKycAdmin(1);toast('Identity approved — user is Tier 2')}).catch(()=>toast('Action failed'))});return 1}
if(x=c('[data-kydoc]')){ask('Request a document copy?','The user is asked to upload a copy of the document; you verify it manually and then approve or reject.',()=>{LWAPI.send('/api/admin/kyc/'+encodeURIComponent(x.dataset.kydoc)+'/request-document','POST',{}).then(()=>{loadKycAdmin(1);toast('Document copy requested')}).catch(()=>toast('Action failed'))});return 1}
if(x=c('[data-kyrj]')){ask('Reject this submission?','Add a short reason — it is shown to the user so they can fix and resubmit.',()=>{const note=(document.querySelector('#asknote')||{}).value||'';if(!note){toast('A reason is required');return}LWAPI.send('/api/admin/kyc/'+encodeURIComponent(x.dataset.kyrj)+'/reject','POST',{note}).then(()=>{loadKycAdmin(1);toast('Submission rejected')}).catch(()=>toast('Action failed'))},true);return 1}
if(x=c('[data-bkap]')){ask('Approve this bank account?','It becomes the published payout account for Flutterwave transfers.',()=>{LWAPI.send('/api/admin/bank-accounts/'+encodeURIComponent(x.dataset.bkap)+'/approve','POST',{}).then(()=>{loadBankAdmin(1);toast('Bank account approved')}).catch(()=>toast('Action failed'))});return 1}
if(x=c('[data-bkrj]')){ask('Reject this bank account?','Add a short reason for the user.',()=>{const note=(document.querySelector('#asknote')||{}).value||'';if(!note){toast('A reason is required');return}LWAPI.send('/api/admin/bank-accounts/'+encodeURIComponent(x.dataset.bkrj)+'/reject','POST',{note}).then(()=>{loadBankAdmin(1);toast('Bank account rejected')}).catch(()=>toast('Action failed'))},true);return 1}
""" + old
s = s.replace(old, handlers, 1)

open(P, 'w').write(s)
print('client patch 1 applied')
