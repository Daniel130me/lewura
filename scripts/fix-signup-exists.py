"""Signup-existing-account UX: map user_already_exists, auto-switch to login, auto-show pin on unverified login."""
P = '/home/z/my-project/frontend/public/index.html'
s = open(P).read()
n = 0

def rep(old, new, why):
    global s, n
    assert s.count(old) == 1, f'anchor x{s.count(old)}: {why}'
    s = s.replace(old, new, 1)
    n += 1
    print('ok:', why)

# 1. emsg: map user_already_exists (sentinel for signup, readable text otherwise)
rep("if(c=='weak_password'||(ctx=='signup'&&/password/.test(m)))return'Choose a stronger password (at least 8 characters).';return'Something went wrong. Please try again.'}",
    "if(c=='weak_password'||(ctx=='signup'&&/password/.test(m)))return'Choose a stronger password (at least 8 characters).';if(c=='user_already_exists')return ctx=='signup'?'exists':'An account already exists with this email. Log in instead.';return'Something went wrong. Please try again.'}",
    'emsg maps user_already_exists')

# 2. signup: on exists -> switch to the login tab with the email prefilled
rep("return}return aerr(emsg(r,'signup'))}\nconst ph=gv('a_phone')",
    """return}const sm=emsg(r,'signup');if(sm=='exists'){A.mode='login';A.email=e;A.step='form';A.msg='This email already has an account. Enter your password to log in — if your email still needs verifying, we will show your code next.';clrPw();authRender();return}return aerr(sm)}
const ph=gv('a_phone')""",
    'signup switches to login on user_already_exists')

# 3. unverified login: verify step + auto-fetch the pin (password already proven server-side)
rep("""if(m=='unverified'){A.step='verify';A.dest=e;A.unv=1;A.cd=0;authRender();aerr('Your email is not verified yet. Enter the code we sent, or request a new one.');return}return aerr(m)}""",
    """if(m=='unverified'){A.step='verify';A.dest=e;A.unv=1;A.cd=0;authRender();aerr('Your email is not verified yet. Your code is shown below — copy it and type it to confirm.');resend();return}return aerr(m)}""",
    'unverified login auto-fetches the pin')

# 4. verify step: status note when arriving from an unverified login
rep("""else if(s=='verify')h=`<h2 class='aht'>Enter your code</h2><p class='mut sm'>We sent a code to <b>${esc(mask(A.dest))}</b>.${em?' You can also use the link in that email.':''}</p>""",
    """else if(s=='verify')h=`<h2 class='aht'>Enter your code</h2><p class='mut sm'>We sent a code to <b>${esc(mask(A.dest))}</b>.${em?' You can also use the link in that email.':''}</p>${A.unv?`<p class='aerr' role='status'>Your email is not verified yet. Your code is shown below — copy it and type it to confirm.</p>`:''}""",
    'verify step shows the unverified status note')

open(P, 'w').write(s)
print(f'{n} patches applied')
