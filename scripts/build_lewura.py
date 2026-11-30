#!/usr/bin/env python3
"""Build the updated Lewura prototype: apply v10 integration patches to the original
single-file HTML and splice in the onboarding + listing-wizard CSS/JS module."""
import sys, pathlib

SRC = pathlib.Path('/home/z/my-project/work/lewura_original/lewura.html')
CSS = pathlib.Path('/home/z/my-project/scripts/v10.css').read_text()
JS  = pathlib.Path('/home/z/my-project/scripts/v10.js').read_text()
OUT = pathlib.Path('/home/z/my-project/work/build/lewura.html')

html = SRC.read_text()
fails = []

def rep(old, new, count=1, label=''):
    global html
    n = html.count(old)
    if n < count:
        fails.append(f'{label}: anchor found {n}x (needed {count}): {old[:90]!r}')
        return
    html = html.replace(old, new, count)

# 1. guests gain pets
rep("Q={loc:'',ci:null,co:null,g:{a:2,c:0}}", "Q={loc:'',ci:null,co:null,g:{a:2,c:0,p:0}}", label='Q.pets')

# 2. guests panel: pets row
rep("const gp=()=>[['a','Adults','Ages 13+',1],['c','Children','Ages 2–12',0]].map(([k,l,s,m])=>`<div class=\"gr2\"><div><b>${l}</b><br><small class=\"mut\">${s}</small></div><div><button data-gc=\"${k}-1\" ${Q.g[k]<=m?'disabled':''}>−</button><b>${Q.g[k]}</b><button data-gc=\"${k}1\" ${Q.g[k]>=10?'disabled':''}>+</button></div></div>`).join('');",
    "const gp=()=>[['a','Adults','Ages 13+',1],['c','Children','Ages 2–12',0],['p','Pets','Service animals welcome',0]].map(([k,l,s,m])=>`<div class=\"gr2\"><div><b>${l}</b><br><small class=\"mut\">${s}</small></div><div><button data-gc=\"${k}-1\" ${Q.g[k]<=m?'disabled':''}>−</button><b>${Q.g[k]}</b><button data-gc=\"${k}1\" ${Q.g[k]>=(k=='p'?5:10)?'disabled':''}>+</button></div></div>`).join('');",
    label='gp.pets')

# 3. search bar guest label shows pets
rep("$('#vg').textContent=ng()+(ng()>1?' guests':' guest');",
    "$('#vg').textContent=ng()+(ng()>1?' guests':' guest')+(Q.g.p?' · '+Q.g.p+' pet'+(Q.g.p>1?'s':''):'');",
    label='vg.pets')

# 4. cards use host-uploaded photos when present
rep("<div class='th' style='--h:${s[8]}'>${im(SP[i])}<b class='vb${isV(i)?'':' nv'}'>",
    "<div class='th' style='--h:${s[8]}'>${im(LWP[i]&&LWP[i][0]||SP[i])}<b class='vb${isV(i)?'':' nv'}'>",
    label='card.photo')

# 5. photo gallery uses host-uploaded photos
rep("PH=i=>(i>=SEEDN||!mediaOk(i))?[]:Array.from({length:12},(_,k)=>SP[(i+k*3)%SP.length])",
    "PH=i=>LWP[i]&&LWP[i].length?LWP[i]:(i>=SEEDN||!mediaOk(i))?[]:Array.from({length:12},(_,k)=>SP[(i+k*3)%SP.length])",
    label='PH.photos')

# 6. im() supports data URLs (host-uploaded photos)
rep("const im=(u,w=640)=>u?`<img src=\"https://images.unsplash.com/photo-${u}?auto=format&fit=crop&w=${w}&q=70\" alt=\"\" loading=\"lazy\" onerror=\"this.remove()\">`:'';",
    "const im=(u,w=640)=>u?String(u).startsWith('data:')?`<img src=\"${u}\" alt=\"\" loading=\"lazy\" onerror=\"this.remove()\">`:`<img src=\"https://images.unsplash.com/photo-${u}?auto=format&fit=crop&w=${w}&q=70\" alt=\"\" loading=\"lazy\" onerror=\"this.remove()\">`:'';",
    label='im.dataurl')

# 6b. host-photo map lives in the core script (used by card/PH from startup)
rep("SP.push('1721222204632-bf9abe6f023f','1680416124510-5eae1beca412','1611094016919-36b65678f3d6','1512914890251-2f96a9b0bbe2','1715985160053-d339e8b6eb94','1638454668466-e8dbd5462f20','1651376589881-0e5a7eb15ae4');",
    "SP.push('1721222204632-bf9abe6f023f','1680416124510-5eae1beca412','1611094016919-36b65678f3d6','1512914890251-2f96a9b0bbe2','1715985160053-d339e8b6eb94','1638454668466-e8dbd5462f20','1651376589881-0e5a7eb15ae4');\nvar LWP={};try{LWP=JSON.parse(localStorage.getItem('lw_lwp')||'{}')}catch(e){}\nconst lwpSave=()=>{try{localStorage.setItem('lw_lwp',JSON.stringify(LWP))}catch(e){}};",
    label='LWP.decl')

# 7/8. amenity catalogue gains wizard items
rep("AMN=['Wi-Fi','Air conditioning','Kitchen','Parking','Power backup','Balcony','Workspace','Pool','Elevator','Security']",
    "AMN=['Wi-Fi','Air conditioning','Kitchen','Parking','Power backup','Balcony','Workspace','Pool','Elevator','Security','TV','PS5','Washing machine']",
    label='AMN')
rep("Elevator:'lift',Security:'shield'}", "Elevator:'lift',Security:'shield','TV':'tv','PS5':'pad','Washing machine':'wash'}", label='AMD')

# 9. ST gains draft state
rep("ST={verified:['Verified property','cok'],pending:['Verification pending','cwt'],rereview:['Re-review requested','cwt'],rejected:['Verification failed','cno'],suspended:['Suspended','cno']};",
    "ST={verified:['Verified property','cok'],pending:['Verification pending','cwt'],rereview:['Re-review requested','cwt'],rejected:['Verification failed','cno'],suspended:['Suspended','cno'],draft:['Draft','cnu']};",
    label='ST.draft')

# 10. checkout summary: guests line with adults/children/pets
rep("${drow('Guests',D.g+' guest'+(D.g>1?'s':''))}", "${drow('Guests',gsum())}", label='drow.gsum')

# 11. reserve click remembers adults/children/pets
rep("else{D.key=null;D.sd={};D.stage=0;D.cs='review';D.rv=null;if(needAuth('#/checkout'))return 1;location.hash='#/checkout'}return 1}",
    "else{D.key=null;D.sd={};D.stage=0;D.cs='review';D.rv=null;D.ac={a:Q.g.a,c:Q.g.c,p:Q.g.p||0};if(needAuth('#/checkout'))return 1;location.hash='#/checkout'}return 1}",
    label='rsv.ac')

# 12. header Sign up goes to the onboarding journey
rep("if(a=='login'||a=='signup'){openAuth({mode:a,ret:location.hash});return 1}",
    "if(a=='signup'){location.hash='#/onboarding';return 1}if(a=='login'){openAuth({mode:a,ret:location.hash});return 1}",
    label='au.signup')

# 13. modal login works for accounts created through onboarding
rep("if(bad)return;if(!authOn()){clrPw();return aerr(emsg({data:{error_code:'not_configured'}}))}",
    "if(bad)return;if(!authOn()){if(A.mode=='login'){const lu=obFindUser(e);if(lu){if(lu.pw!==pw){fe('a_pw','Incorrect email or password.');clrPw();return}obLogin(lu);clrPw();return}}clrPw();return aerr(emsg({data:{error_code:'not_configured'}}))}",
    label='au.locallogin')

# 14. router hook for onboarding
rep("function route(){const h=location.hash,p=$('#pg');let m;",
    "function route(){const h=location.hash,p=$('#pg');let m;if(obRoute(h))return;",
    label='route.ob')

# 15. click chain hook for wizard + onboarding
rep("if(hxClick(e))return 1;if(scClick(e))return 1;if(auClick(e))return 1;if(bkClick(e))return 1;if(stClick(e))return 1;",
    "if(hxClick(e))return 1;if(scClick(e))return 1;if(auClick(e))return 1;if(bkClick(e))return 1;if(stClick(e))return 1;if(wzClick(e))return 1;",
    label='pgClick.wz')

# 16. dashboard empty state
rep("${note}${al.length?`", "${note}${!d.demo&&!d.listings.length?dshEmpty():''}${al.length?`", label='dash.empty')

# 17. home tabs become Shortlets / Rent / Sale / Services
rep("$('.sbw').insertAdjacentHTML('beforebegin',`<div class='swt'><button class='on' data-sw='s'>Stays</button><button data-sw='v'>Services</button></div>`);",
    "$('.sbw').insertAdjacentHTML('beforebegin',`<div class='swt'><button class='on' data-sw='s'>Shortlets</button><button data-sw='rent'>Rent</button><button data-sw='sale'>Sale</button><button data-sw='v'>Services</button></div>`);",
    label='swt.tabs')

# 18-20. lightbox photo counts
rep("let lbk=0;const lbShow=()=>{$('#lbw').innerHTML=im(PH(D.i)[lbk],1400)||'';$('#lbc').textContent=`${lbk+1} / 12`},lbOpen=k=>{lbk=k;lbShow();$('#lb').classList.add('on')};",
    "let lbk=0;const lbShow=()=>{const P=PH(D.i),n=P.length||12;$('#lbw').innerHTML=im(P[lbk],1400)||'';$('#lbc').textContent=`${lbk+1} / ${n}`},lbOpen=k=>{lbk=k;lbShow();$('#lb').classList.add('on')};",
    label='lb.show')
rep("if(x=c('[data-lb]')){lbk=(lbk+ +x.dataset.lb+12)%12;lbShow();return 1}",
    "if(x=c('[data-lb]')){const n=PH(D.i).length||12;lbk=(lbk+ +x.dataset.lb+n)%n;lbShow();return 1}",
    label='lb.nav')
rep("<button class='btn ghost vall' data-gal='0'>View all photos · 12</button>",
    "<button class='btn ghost vall' data-gal='0'>View all photos · ${PH(i).length||12}</button>",
    label='gal.count')

# 21-25. photo fallbacks in booking rows, dashboard, trip list, checkout, view modal
rep("const th=b=>`<span class='th hth' style='--h:${S[b.i][8]}'>${im(SP[b.i],120)}</span>`;",
    "const th=b=>`<span class='th hth' style='--h:${S[b.i][8]}'>${im(LWP[b.i]&&LWP[b.i][0]||SP[b.i],120)}</span>`;",
    count=2, label='th.bkrows')
rep("<span class='th hth' style='--h:${S[l.i][8]}'>${im(SP[l.i],120)}</span>",
    "<span class='th hth' style='--h:${S[l.i][8]}'>${im(LWP[l.i]&&LWP[l.i][0]||SP[l.i],120)}</span>",
    label='th.dashrow')
rep("<div class='th tr2i' style='--h:${s[8]}'>${im(SP[b.stay],300)}</div>",
    "<div class='th tr2i' style='--h:${s[8]}'>${im(LWP[b.stay]&&LWP[b.stay][0]||SP[b.stay],300)}</div>",
    label='th.triplist')
rep("<div class='th pth' style='--h:${s[8]}'>${im(SP[D.i],200)}</div>",
    "<div class='th pth' style='--h:${s[8]}'>${im(LWP[D.i]&&LWP[D.i][0]||SP[D.i],200)}</div>",
    label='th.pth')
rep("<div class='th dt' style='--h:${s?it[8]:it[4]}'>${im(s?SP[i]:VP[i],900)}</div>",
    "<div class='th dt' style='--h:${s?it[8]:it[4]}'>${im(s?(LWP[i]&&LWP[i][0]||SP[i]):VP[i],900)}</div>",
    label='th.view')

# 26. splice CSS before </style>
if '</style></head>' not in html:
    fails.append('css: anchor </style></head> missing')
else:
    html = html.replace('</style></head>', CSS + '\n</style></head>', 1)

# 27. splice v10 module before the final init line
fin = "\nrenderAcct();\nR();stays();rv();route();\n</script>"
if fin not in html:
    fails.append('js: final init anchor missing')
else:
    html = html.replace(fin, '\n' + JS + fin, 1)

if fails:
    print('BUILD FAILED:'); [print(' -', f) for f in fails]; sys.exit(1)

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(html)
print(f'OK — wrote {OUT} ({len(html):,} bytes)')
