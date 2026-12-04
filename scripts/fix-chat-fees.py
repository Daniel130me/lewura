"""Frontend: remove fees, gate host identity behind payment, real platform chat."""
import re

P = '/home/z/my-project/frontend/public/index.html'
s = open(P).read()
n = 0

def rep(old, new, why, count=1):
    global s, n
    assert s.count(old) == count, f'anchor x{s.count(old)} (want {count}): {why}'
    s = s.replace(old, new, count if count else 1)
    n += 1
    print('ok:', why)

# ── 1. FEES ────────────────────────────────────────────────────────────────
# dead legacy checkout helpers carry fee math/labels — drop them entirely
for dead in ("function price0(){", "const lines0=p=>`", "const checkout0=()=>{"):
    a = s.find(dead)
    assert a != -1, dead
    b = s.find('\n', a)
    assert b != -1 and b - a < 9000
    s = s[:a] + s[b + 1:]
    n += 1
print('ok: dead checkout0/price0/lines0 removed')

rep("const mon=n=>'₦'+Math.round(n).toLocaleString(),FEE={clean:10000,svc:.05},AD=[",
    "const mon=n=>'₦'+Math.round(n).toLocaleString(),AD=[",
    'FEE removed from globals')

rep("const CFG={clean:10000,gfee:.05,sfee:.05,ciHrs:24,",
    "const CFG={ciHrs:24,",
    'CFG fee knobs removed')

rep("st=s[5]*(n-weN)+weR*weN,gf=(st+CFG.clean)*CFG.gfee,sv=items.reduce((a,x)=>a+x.p,0),sf=sv*CFG.sfee,dep=DEP(i),nr=st+CFG.clean+gf+sv+sf;return{n,rate:s[5],st,weN,wp,cl:CFG.clean,gf,items:items.map(x=>({n:x.n,p:x.p,u:x.u})),sv,sf,tax:0,dep,nr,tot:nr+dep}}",
    "st=s[5]*(n-weN)+weR*weN,sv=items.reduce((a,x)=>a+x.p,0),dep=DEP(i),nr=st+sv;return{n,rate:s[5],st,weN,wp,items:items.map(x=>({n:x.n,p:x.p,u:x.u})),sv,tax:0,dep,nr,tot:nr+dep}}",
    'quote(): no cleaning/service fees')

rep("""return R(`${mon(q.rate)} × ${q.n} night${q.n>1?'s':''}`,mon(q.st))+R('Cleaning fee',mon(q.cl),'Non-refundable')+R(`Guest service fee (${pct(CFG.gfee)})`,mon(q.gf),'Non-refundable, provisional rate')+q.items.map(x=>R(x.n,mon(x.p),`${mon(x.p)} per ${x.u} × 1`)).join('')+(q.items.length?R(`Service fee on add-ons (${pct(CFG.sfee)})`,mon(q.sf),'Non-refundable, provisional rate'):'')+(q.tax?R('Taxes',mon(q.tax)):'')""",
    """return R(`${mon(q.rate)} × ${q.n} night${q.n>1?'s':''}`,mon(q.st))+q.items.map(x=>R(x.n,mon(x.p),`${mon(x.p)} per ${x.u} × 1`)).join('')+(q.tax?R('Taxes',mon(q.tax)):'')""",
    'qlines(): fee rows removed')

rep("<p class='mut sm'>Provisional: fee rates, deposit and policies are configurable placeholders, not final.</p>",
    "<p class='mut sm'>Provisional: deposit and cancellation policies are configurable placeholders, not final.</p>",
    'qlines note reworded')

rep("${mon(x.p)} per ${x.u} × 1, plus ${pct(CFG.sfee)} service fee (provisional)",
    "${mon(x.p)} per ${x.u} × 1",
    'tSv add-on fee mention removed')

# ── 2. HOST IDENTITY GATING (hostSec) ─────────────────────────────────────
rep("""function hostSec(i){const x=lx(i),c=x.checks||{},li=(ok,t)=>`<li>${ic(ok?'check':'x',16)} ${t}${ok?'':' (pending)'}</li>`;return`<div class='sec'><h2>Know who you're booking with.</h2><p class='mut'>Lewura checks provider identities and property information as part of its verification process. See the status of the checks completed for this listing.</p><div class='hb2'><div class='bx2'><div style='display:flex;gap:14px;align-items:center'><div class='av2'>${esc(x.host.name[0])}</div><div><b style='font-size:17px'>Hosted by ${esc(x.host.name)}</b><br><span class='mut sm'>Property host · Lagos, Nigeria</span></div></div><span class='chip ${x.host.verified?'cok':'cwt'}'>${x.host.verified?ic('check',12)+' Verified provider · Identity verified':'Host identity not yet verified'}</span><div style='display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap'><span class='mut sm'>Questions before you book? Ask about amenities, access or other details.</span><button class='btn ghost' data-t='Messaging the host opens once you log in.'>Contact host</button></div></div>""",
    """function hostSec(i){const x=lx(i),c=x.checks||{},li=(ok,t)=>`<li>${ic(ok?'check':'x',16)} ${t}${ok?'':' (pending)'}</li>`;const paidBk=BK.find(b=>b.stay==i&&b.pay&&b.pay.state=='success');const hostCard=paidBk?`<div class='bx2'><div style='display:flex;gap:14px;align-items:center'><div class='av2'>${esc(x.host.name[0])}</div><div><b style='font-size:17px'>Hosted by ${esc(x.host.name)}</b><br><span class='mut sm'>Property host · Lagos, Nigeria</span></div></div><span class='chip ${x.host.verified?'cok':'cwt'}'>${x.host.verified?ic('check',12)+' Verified provider · Identity verified':'Host identity not yet verified'}</span><div style='display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap'><span class='mut sm'>Your booking is paid — chat is unlocked. The host's phone and email are shared inside the chat.</span><button class='btn' data-openchat='${esc(paidBk.code||'')}'>${ic('users',16)} Message host</button></div></div>`:`<div class='bx2'><div style='display:flex;gap:14px;align-items:center'><div class='av2' style='filter:grayscale(1)'>${ic('lock',18)}</div><div><b style='font-size:17px'>Identity-verified host</b><br><span class='mut sm'>Details unlock after payment</span></div></div><span class='chip ${x.host.verified?'cok':'cwt'}'>${x.host.verified?ic('check',12)+' Host identity verified by Lewura':'Host identity not yet verified'}</span><p class='mut sm'>Lewura keeps the host's name, phone number and email private until your booking is paid. All communication happens in platform chat — messaging unlocks with payment, and contact details are shared there. Never pay or chat outside Lewura.</p></div>`;return`<div class='sec'><h2>Know who you're booking with.</h2><p class='mut'>Lewura checks provider identities and property information as part of its verification process. See the status of the checks completed for this listing.</p><div class='hb2'>${hostCard}""",
    'hostSec: masked pre-payment, revealed with chat post-payment')

# ── 3. REAL PLATFORM CHAT ─────────────────────────────────────────────────
rep("""function inboxPage(){const mm=location.hash.match(/^#\\/inbox\\/(.+)$/),id=mm&&decodeURIComponent(mm[1]),b=id&&BK.find(x=>x.id==id);
if(b){PT='Host · '+hostN(b.stay);const m=b.msgs||[];return`<div class='chat'><div class='chm'>${m.length?m.map(x=>`<div class='msg'><span>${esc(x.text)}</span><small>${new Date(x.t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</small></div>`).join(''):`<p class='mut sm' style='text-align:center'>Say hello about ${esc(S[b.stay][0])}.</p>`}<p class='mut sm' style='text-align:center'>Prototype: messages stay in this browser. No host will reply.</p></div><form id='chf' class='chi' data-b='${b.id}'><input id='ch_t' placeholder='Type to start chatting...' aria-label='Message' autocomplete='off'><button class='btn' aria-label='Send'>${ic('send',18)}</button></form></div>`}
PT='Inbox';return`<h1 class='h1s'>Inbox</h1><p class='simb' style='margin-top:12px'>Prototype: messages stay in this browser.</p>${BK.length?BK.map(x=>`<button class='th2' data-go='#/inbox/${x.id}'><span class='av'>${hostN(x.stay)[0]}</span><span style='flex:1;min-width:0'><b>${hostN(x.stay)}</b><br><span class='mut sm'>${S[x.stay][0]}</span><br><span class='mut sm'>${x.msgs&&x.msgs.length?esc(x.msgs[x.msgs.length-1].text):'No messages yet'}</span></span></button>`).join(''):`<div class='bx2'><b>No messages yet</b><span class='mut sm'>Conversations with hosts appear here once you have a booking.</span></div>`}`}
function chSend(){const f=$('#chf'),b=BK.find(x=>x.id==f.dataset.b),t=gv('ch_t').trim();if(!b||!t)return;(b.msgs=b.msgs||[]).push({t:Date.now(),text:t});saveBK();rr();setTimeout(()=>{const i=$('#ch_t');if(i)i.focus()},0)}""",
    """let CHAT={list:null,cur:null,es:null,seen:{}};
function chatTeardown(){if(CHAT.es){try{CHAT.es.close()}catch(e){}CHAT.es=null}CHAT.cur=null}
const fmtTm=iso=>{try{return new Date(iso).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}catch(e){return''}};
function chatBubble(m){return`<div class='msg${m.mine?' mine':''}' data-cmid='${esc(m.id)}'><span>${esc(m.body)}</span><small>${fmtTm(m.at)}</small></div>`}
function chatAppend(m){const holder=$('#chm');if(!holder)return;if(CHAT.seen[m.id])return;CHAT.seen[m.id]=1;const empty=holder.querySelector('p');if(empty)empty.remove();const t=document.createElement('div');t.innerHTML=chatBubble(m);holder.appendChild(t.firstChild);holder.scrollTop=holder.scrollHeight}
function chatOpenThread(tid){chatTeardown();CHAT.cur=tid;const el=$('#pg');if(typeof LWAPI==='undefined'||!LWAPI.tok()){location.hash='#';return}LWAPI.get('/api/chat/threads/'+encodeURIComponent(tid)).then(d=>{if(CHAT.cur!=tid)return;const t=d.thread,ms=d.messages||[];ms.forEach(m=>{CHAT.seen[m.id]=1});const c=t.contact||{};(ms.length?ms.forEach(chatAppend):0);el.innerHTML=`<div class='chat'><div class='bx2' style='margin-bottom:10px'><div class='r'><div style='min-width:0'><b>${esc(c.name||(t.listing&&t.listing.title)||'Lewura user')}</b><br><span class='mut sm'>${t.listing?esc(t.listing.title)+(t.bookingCode?' · '+esc(t.bookingCode):''):''}</span></div><span class='chip cok'>${ic('check',12)} Paid booking · chat unlocked</span></div>${c.phone||c.email?`<div style='margin-top:8px;display:grid;gap:4px'><span class='sm'>${c.phone?`<a href='tel:${esc(c.phone)}'>${ic('card',14)} ${esc(c.phone)}</a>`:''}${c.email?`<a href='mailto:${esc(c.email)}'>${ic('nuser',14)} ${esc(c.email)}</a>`:''}</span><span class='mut sm'>Contact shared because this booking is paid. Keep all communication on Lewura.</span></div>`:''}</div><div class='chm' id='chm'>${ms.length?'':`<p class='mut sm' style='text-align:center'>Say hello — all communication stays on Lewura.</p>`}</div><form id='chf' class='chi'><input id='ch_t' placeholder='Write a message…' aria-label='Message' autocomplete='off' maxlength='2000'><button class='btn' aria-label='Send'>${ic('send',18)}</button></form></div>`;ms.forEach(chatAppend);const box=$('#chm');if(box)box.scrollTop=box.scrollHeight;const es=new EventSource('/api/chat/threads/'+encodeURIComponent(tid)+'/stream?tok='+encodeURIComponent(LWAPI.tok()));CHAT.es=es;es.onmessage=ev=>{try{const d=JSON.parse(ev.data);if(d&&d.message)chatAppend(d.message)}catch(e){}}}).catch(()=>{el.innerHTML=`<div class='w'><div class='bx2'><b>Could not open the conversation</b><span class='mut sm'>Chats exist for paid bookings. Check your connection and try again.</span><div><button class='btn' data-go='#/trip'>My trips</button></div></div></div>`})}
function openChatByCode(code){if(!code){toast('Chat unlocks after your booking is paid');return}if(typeof LWAPI==='undefined'||!LWAPI.tok()){needAuth('#/inbox');return}LWAPI.send('/api/chat/threads','POST',{code:code}).then(r=>{location.hash='#/inbox/'+r.thread.id}).catch(()=>toast('Chat unlocks after your booking is paid'))}
function chatListInto(el){if(!el)return;LWAPI.get('/api/chat/threads').then(d=>{CHAT.list=d.threads||[];el.innerHTML=CHAT.list.length?CHAT.list.map(t=>`<button class='th2' data-chat='${esc(t.id)}'><span class='av'>${esc(((t.contact&&t.contact.name)||'?')[0])}</span><span style='flex:1;min-width:0'><b>${esc((t.contact&&t.contact.name)||'Lewura user')}</b><br><span class='mut sm'>${t.listing?esc(t.listing.title):''}</span><br><span class='mut sm'>${t.lastMessage?esc(t.lastMessage.body):'No messages yet — say hello.'}</span></span></button>`).join(''):`<div class='bx2'><b>No conversations yet</b><span class='mut sm'>Chat unlocks after a booking is paid — message your host from the stay page or the confirmation screen.</span></div>`}).catch(()=>{el.innerHTML=`<div class='bx2'><b>Could not load conversations</b><span class='mut sm'>Check your connection and reload.</span></div>`})}
function inboxPage(){PT='Inbox';if(typeof LWAPI==='undefined'||!LWAPI.tok())return`<h1 class='h1s'>Inbox</h1><div class='bx2' style='margin-top:12px'><b>Sign in to see your conversations</b><span class='mut sm'>Chat with your host unlocks once a stay booking is paid. All communication happens on Lewura — host contact details are shared inside the chat, never publicly.</span><div><button class='btn' data-auth='login'>Log in</button></div></div>`;setTimeout(()=>chatListInto($('#chat_list')),0);return`<h1 class='h1s'>Inbox</h1><p class='mut' style='margin-top:8px'>Conversations with hosts and guests. A chat exists for each paid booking — contact details are shared inside it.</p><div id='chat_list' style='margin-top:12px'><p class='mut'>Loading conversations…</p></div>`}
function chSend(){const f=$('#chf'),t=gv('ch_t').trim();if(!f||!t||!CHAT.cur)return;const inp=$('#ch_t');inp.value='';LWAPI.send('/api/chat/threads/'+encodeURIComponent(CHAT.cur)+'/messages','POST',{body:t}).then(r=>{chatAppend(r.message);setTimeout(()=>{const i=$('#ch_t');if(i)i.focus()},0)}).catch(()=>{inp.value=t;toast('Message not sent — try again')})}""",
    'inbox: real server chat + SSE + per-thread view')

# route(): close any live chat stream before rendering the next page
rep("function route(){const h=location.hash,p=$('#pg');let m;",
    "function route(){const h=location.hash,p=$('#pg');let m;try{chatTeardown()}catch(e){}",
    'route(): teardown SSE on navigation')

# click handlers: open a thread, open by booking code
rep("if(x=c('[data-agcopy]')){",
    "if(x=c('[data-chat]')){chatOpenThread(x.dataset.chat);return 1}\nif(x=c('[data-openchat]')){openChatByCode(x.dataset.openchat);return 1}\nif(x=c('[data-agcopy]')){",
    'click handlers for chat entry points')

# confirmation: message-your-host CTA on paid bookings
rep("""<div class='rowb'><button class='btn' data-go='#'>Go to Home</button><button class='btn ghost' data-go='#/trip/${b.id}'>View booking details</button></div>""",
    """<div class='rowb'><button class='btn' data-go='#'>Go to Home</button><button class='btn ghost' data-go='#/trip/${b.id}'>View booking details</button>${good&&b.code?`<button class='btn ghost' data-openchat='${esc(b.code)}'>Message your host</button>`:''}</div>""",
    'confirmation: chat CTA')

# host dashboard inbox: real conversations instead of prototype booking list
rep("""const l=d.bookings.filter(b=>b.real);return`<div class='hpg'><div class='hwel'><h1>Inbox</h1><p class='mut'>Conversations linked to bookings on your properties.</p></div><div class='hcard'>${l.length?l.map(b=>`<button class='hlp' style='width:100%;text-align:left' data-go='#/inbox/${b.id}'><span class='av'>${esc(b.guest[0])}</span><div><b>${esc(b.guest)}</b><br><span class='mut sm'>${esc(S[b.i][0])}</span></div></button>`).join(''):`<div class='hemp'><b>No messages yet</b><span class='mut'>${d.demo?'Sample data has no conversations.':'Guest conversations appear here once guests book your property.'}</span></div>`}</div></div>`}""",
    """return`<div class='hpg'><div class='hwel'><h1>Inbox</h1><p class='mut'>Conversations with guests. A chat exists for each paid booking — the guest's contact details are shared inside it.</p></div><div class='hcard' id='hchat'>${typeof LWAPI!=='undefined'&&LWAPI.tok()?'<p class="mut">Loading conversations…</p>':`<div class='hemp'><b>Sign in required</b><span class='mut'>Guest conversations appear here once you sign in.</span></div>`}</div></div>`+(typeof LWAPI!=='undefined'&&LWAPI.tok()?(setTimeout(()=>chatListInto($('#hchat')),0),''):'')}""",
    'hostInbox: real chat list')

# logout also closes the chat stream
rep("try{localStorage.removeItem('lw_own_agent')}catch(e){}AGMD.uid='';",
    "try{localStorage.removeItem('lw_own_agent')}catch(e){}try{chatTeardown()}catch(e){}CHAT.list=null;CHAT.cur=null;CHAT.seen={};AGMD.uid='';",
    'logout: chat teardown')

open(P, 'w').write(s)
print(f'{n} patches applied')
