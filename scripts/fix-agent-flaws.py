"""Fix agent identity leak, referral deep-link routing, and per-user state isolation."""
import re, sys

P = '/home/z/my-project/frontend/public/index.html'
s = open(P).read()
n = 0

def rep(old, new, why):
    global s, n
    assert s.count(old) == 1, f'anchor not unique ({s.count(old)}x): {why}'
    s = s.replace(old, new, 1)
    n += 1
    print('ok:', why)

# 1. remove the unnecessary commission statement from the agent dashboard
rep("""<p class='mut sm'>Commission percentages are set platform-wide by the admin and are paid from the platform share — the guest price never changes. Your code rides along on every link you share; the credit is automatic.</p>""",
    '', 'remove commission statement')

# 2. stay deep-link: parse agent/lid FIRST, resolve lid via server fetch when unknown,
#    never bounce to home when a lid is present (that was the "pasted link shows home page" bug)
a = s.find("if(m=h.match(/^#\\/stay\\/(\\d+)/)){")
b = s.find("if(!D.ci||D.co<=D.ci){", a)
assert a != -1 and b != -1 and b - a < 1200, 'route span not found'
old_seg = s[a:b]
assert 'lidm' in old_seg and 'trackAgent' in old_seg, 'unexpected route segment'
new_seg = """if(m=h.match(/^#\\/stay\\/(\\d+)/)){const aq=h.split('?')[1]||'';const am2=aq.match(/agent=([A-Za-z0-9-]{4,16})/);if(am2){AGCODE=am2[1];try{localStorage.setItem('lw_agent',AGCODE)}catch(e){}if(typeof LWsync!=='undefined'&&LWsync.trackAgent)LWsync.trackAgent(+m[1])}const lidm=(aq.match(/lid=([A-Za-z0-9_-]{10,40})/)||[])[1];let ti=+m[1];if(lidm){const li=typeof LWindexOf==='function'?LWindexOf(lidm):null;if(li!=null)ti=li;else{pg(stayLoading());agLidOpen(lidm);return}}else if(!S[ti]){location.hash='#';return}if(D.i!=ti){D.ad=[];D.key=null;D.sd={};D.g=0}D.i=ti;"""
s = s[:a] + new_seg + s[b:]
n += 1
print('ok: stay route lid-first (positional replace)')

# 3. loading placeholder shown while the server fetch resolves the lid
rep("function agLidOpen(lid){",
    """function stayLoading(){PT='Stay';return `<section class='w' style='min-height:46vh;display:grid;place-items:center'><p class='mut'>Opening property…</p></section>`}
function agLidOpen(lid){""",
    'stayLoading helper')

# 4. dead lid: leave the loading page instead of sticking on it forever
rep("catch(e){toast('That property link is no longer live.')}finally{delete AGLID.busy[lid]}",
    "catch(e){toast('That property link is no longer live.');if(location.hash.indexOf('#/stay/')===0)location.hash='#'}finally{delete AGLID.busy[lid]}",
    'agLidOpen dead link goes home')

# 5. agent dashboard cache is keyed to the signed-in user — no more Amaka Obi for other accounts
rep("let AGMD={me:null,stats:null,listings:[],earnings:[],cat:[],loaded:0,loading:0};",
    "let AGMD={uid:'',me:null,stats:null,listings:[],earnings:[],cat:[],loaded:0,loading:0};",
    'AGMD gets uid field')

rep("""function loadAgentData(force){if(AGMD.loading||(AGMD.loaded&&!force))return;if(typeof LWAPI==='undefined'||!LWAPI.tok())return;AGMD.loading=1;LWAPI.get('/api/agents/me').then(function(d){AGMD.me=d.profile||null;AGMD.stats=d.stats||null;try{if(AGMD.me&&AGMD.me.code)localStorage.setItem('lw_own_agent',AGMD.me.code)}catch(e){}if(!AGMD.me){AGMD.loaded=1;AGMD.loading=0;rr();return}return Promise.all([LWAPI.get('/api/agents/listings').catch(function(){return{items:[]}}),LWAPI.get('/api/agents/earnings').catch(function(){return{items:[],stats:null}})]).then(function(r){AGMD.listings=r[0].items||[];AGMD.earnings=r[1].items||[];AGMD.eStats=r[1].stats||null;AGMD.loaded=1;AGMD.loading=0;rr()})}).catch(function(){AGMD.loaded=1;AGMD.loading=0;rr()})}""",
    """function loadAgentData(force){const uid=AS.sess&&AS.sess.user?AS.sess.user.id:'';if(AGMD.uid!==uid){AGMD.uid=uid;AGMD.me=null;AGMD.stats=null;AGMD.listings=[];AGMD.earnings=[];AGMD.cat=[];AGMD.loaded=0;AGMD.loading=0;try{localStorage.removeItem('lw_own_agent')}catch(e){}}if(AGMD.loading||(AGMD.loaded&&!force))return;if(typeof LWAPI==='undefined'||!LWAPI.tok())return;AGMD.loading=1;LWAPI.get('/api/agents/me').then(function(d){if((AS.sess&&AS.sess.user?AS.sess.user.id:'')!==uid)return;AGMD.me=d.profile||null;AGMD.stats=d.stats||null;try{if(AGMD.me&&AGMD.me.code)localStorage.setItem('lw_own_agent',AGMD.me.code);else localStorage.removeItem('lw_own_agent')}catch(e){}if(!AGMD.me){AGMD.loaded=1;AGMD.loading=0;rr();return}return Promise.all([LWAPI.get('/api/agents/listings').catch(function(){return{items:[]}}),LWAPI.get('/api/agents/earnings').catch(function(){return{items:[],stats:null}})]).then(function(r){if((AS.sess&&AS.sess.user?AS.sess.user.id:'')!==uid)return;AGMD.listings=r[0].items||[];AGMD.earnings=r[1].items||[];AGMD.eStats=r[1].stats||null;AGMD.loaded=1;AGMD.loading=0;rr()})}).catch(function(){if((AS.sess&&AS.sess.user?AS.sess.user.id:'')!==uid)return;AGMD.loaded=1;AGMD.loading=0;rr()})}""",
    'loadAgentData: per-user cache + stale-response guards')

# 6. logout wipes every per-user piece of client state
rep("""async function logout(){const t=AS.sess&&AS.sess.access_token;clearSess();try{obSetSess(null)}catch(e){}$('#ov').classList.remove('on');if(t)api('/auth/v1/logout',{tok:t});loadBK();renderAcct();""",
    """async function logout(){const t=AS.sess&&AS.sess.access_token;clearSess();try{obSetSess(null)}catch(e){}try{localStorage.removeItem('lw_own_agent')}catch(e){}AGMD.uid='';AGMD.me=null;AGMD.stats=null;AGMD.listings=[];AGMD.earnings=[];AGMD.cat=[];AGMD.loaded=0;AGMD.loading=0;KYC={uid:'',loaded:0,tier:0,status:'NONE',identity:null,pending:null,bank:null,pendingBank:null};try{localStorage.removeItem(WZK)}catch(e){}WZ={step:0,data:null,photos:[],pv:null};W.clear();try{wLoad()}catch(e){}$('#ov').classList.remove('on');if(t)api('/auth/v1/logout',{tok:t});loadBK();renderAcct();""",
    'logout wipes agent/KYC/wizard/wishlist state')

# 7. KYC is per-user too — a Tier 2 badge must never survive an account switch
rep("let KYC={loaded:0,tier:0,status:'NONE',identity:null,pending:null,bank:null,pendingBank:null};",
    "let KYC={uid:'',loaded:0,tier:0,status:'NONE',identity:null,pending:null,bank:null,pendingBank:null};",
    'KYC gets uid field')

rep("""function loadKYC(force){if(typeof LWAPI==='undefined'||!LWAPI.tok()){KYC.loaded=0;return Promise.resolve()}if(KYC.loaded&&!force)return Promise.resolve();""",
    """function loadKYC(force){if(typeof LWAPI==='undefined'||!LWAPI.tok()){KYC.loaded=0;return Promise.resolve()}const uid=AS.sess&&AS.sess.user?AS.sess.user.id:'';if(KYC.uid!==uid){KYC.uid=uid;KYC.loaded=0;KYC.tier=0;KYC.status='NONE';KYC.identity=null;KYC.pending=null;KYC.bank=null;KYC.pendingBank=null}if(KYC.loaded&&!force)return Promise.resolve();""",
    'loadKYC resets when the signed-in user changes')

# 8. wishlist becomes per-user (was one global key shared by every account)
rep("function bkKey(){return AS&&AS.sess&&AS.sess.user?'lw_bk_'+AS.sess.user.id:'lw_bk'}",
    """function bkKey(){return AS&&AS.sess&&AS.sess.user?'lw_bk_'+AS.sess.user.id:'lw_bk'}
function wishKey(){return AS&&AS.sess&&AS.sess.user?'lw_wish_'+AS.sess.user.id:'lw_wish'}""",
    'wishKey per user')

rep("const wSave=()=>{try{localStorage.setItem('lw_wish',JSON.stringify([...W]))}catch(e){}",
    "const wSave=()=>{try{localStorage.setItem(wishKey(),JSON.stringify([...W]))}catch(e){}",
    'wSave uses wishKey')

rep("function wLoad(){try{JSON.parse(localStorage.getItem('lw_wish')||'[]').forEach(i=>{if(S[i])W.add(i)})}catch(e){}",
    "function wLoad(){W.clear();try{JSON.parse(localStorage.getItem(wishKey())||'[]').forEach(i=>{if(S[i])W.add(i)})}catch(e){}",
    'wLoad resets W and reads wishKey')

# 9. reloading the profile (login / boot) also reloads that user's wishlist
rep("if(r.ok&&Array.isArray(r.data))AS.profile=r.data[0]||null;try{renderAcct()}catch(e){}",
    "if(r.ok&&Array.isArray(r.data))AS.profile=r.data[0]||null;try{wLoad()}catch(e){}try{renderAcct()}catch(e){}",
    'loadProfile reloads wishlist')

open(P, 'w').write(s)
print(f'{n} patches applied')
