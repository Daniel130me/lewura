'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { api, ApiError } from '@/lib/api';
import { mask } from '@/lib/format';
import { useSession, useToast } from '@/lib/session';

/**
 * Signup — the prototype's 4-step onboarding: email → 4-digit code →
 * password → complete account. The session starts at the password step; the
 * account step PATCHes the profile.
 *
 * SIMULATED (flagged): email delivery is not connected. The API returns the
 * code in `devCode` outside production and we show it in a banner, exactly
 * like the prototype did.
 */
export default function SignupPage() {
  const router = useRouter();
  const toast = useToast();
  const { refresh } = useSession();

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [devCode, setDevCode] = useState('');
  const [code, setCode] = useState<string[]>(['', '', '', '']);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  // Profile fields (step 4)
  const [name, setName] = useState('');
  const [country, setCountry] = useState('Nigeria');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [nin, setNin] = useState('');
  const [agree, setAgree] = useState(false);

  const codeRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Auto-focus the first code box when the verify step opens.
  useEffect(() => {
    if (step === 2) codeRefs.current[0]?.focus();
  }, [step]);

  function stepHead(): { title: string; sub: string; at: number } {
    return {
      1: { title: 'Create your account', sub: 'Start booking stays and services', at: 1 },
      2: { title: 'Verify email', sub: `Enter the four digit code sent to ${mask(email)}`, at: 2 },
      3: { title: 'Create password', sub: 'Use at least 8 characters', at: 3 },
      4: { title: 'Complete your account', sub: 'Help us personalize your experience', at: 3 },
    }[step]!;
  }

  async function submitEmail(): Promise<void> {
    setErr('');
    setBusy(true);
    try {
      const res = await api<{ next: string; devCode?: string }>('/auth/email', {
        method: 'POST',
        body: { email },
      });
      if (res.next === 'password') {
        // Verified earlier but password never set — jump ahead.
        setStep(3);
      } else {
        setDevCode(res.devCode ?? '');
        setStep(2);
      }
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not start signup');
    } finally {
      setBusy(false);
    }
  }

  async function resend(): Promise<void> {
    setBusy(true);
    try {
      const res = await api<{ devCode?: string }>('/auth/email', { method: 'POST', body: { email } });
      setDevCode(res.devCode ?? '');
      toast('A new code was sent');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Could not resend', 'err');
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(): Promise<void> {
    setErr('');
    const joined = code.join('');
    if (!/^\d{4}$/.test(joined)) {
      setErr('Enter the 4-digit code');
      return;
    }
    setBusy(true);
    try {
      await api('/auth/verify', { method: 'POST', body: { email, code: joined } });
      setStep(3);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Verification failed');
    } finally {
      setBusy(false);
    }
  }

  async function submitPassword(): Promise<void> {
    setErr('');
    if (password.length < 8) {
      setErr('Use at least 8 characters');
      return;
    }
    if (password !== confirm) {
      setErr('Passwords do not match');
      return;
    }
    setBusy(true);
    try {
      await api('/auth/password', { method: 'POST', body: { email, password } });
      await refresh();
      setStep(4);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not set password');
    } finally {
      setBusy(false);
    }
  }

  async function completeAccount(): Promise<void> {
    setErr('');
    const [firstName = '', ...rest] = name.trim().split(/\s+/);
    const lastName = rest.join(' ');
    if (!firstName || !lastName) {
      setErr('Enter your first and last name');
      return;
    }
    if (!agree) {
      setErr('Please agree to the terms to continue');
      return;
    }
    setBusy(true);
    try {
      await api('/auth/me', {
        method: 'PATCH',
        body: { firstName, lastName, country, phone, dob, nin: nin.replace(/\s/g, '') },
      });
      await refresh(); // pick up the new name for the personalised greeting
      toast('Account complete — welcome to Lewura');
      router.push('/');
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not save your details');
      if (e instanceof ApiError && e.details) {
        setErr(`${e.message} — ${(e.details as { message: string }[]).map((d) => d.message).join('; ')}`);
      }
    } finally {
      setBusy(false);
    }
  }

  const head = stepHead();

  return (
    <section className="w obpg">
      <div className="obc">
        <p className="obstep">{step === 4 ? 'Last step' : `Step ${Math.min(step, 3)} of 3`}</p>
        <h1 className="obh">{head.title}</h1>
        <p className="obs">{head.sub}</p>

        {step === 1 && (
          <form
            className="obf"
            onSubmit={(e) => {
              e.preventDefault();
              void submitEmail();
            }}
            noValidate
          >
            <label className="f">Email address
              <input
                type="email"
                required
                placeholder="you@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
              <em />
            </label>
            {err && <p className="aerr" role="alert">{err}</p>}
            <button className="btn abtn" disabled={busy || !email}>{busy ? 'Sending…' : 'Continue'}</button>
            <p className="mut sm" style={{ textAlign: 'center' }}>
              Already have an account? <a className="lnk" href="/login">Log in</a>
            </p>
          </form>
        )}

        {step === 2 && (
          <form
            className="obf"
            onSubmit={(e) => {
              e.preventDefault();
              void submitCode();
            }}
            noValidate
          >
            {devCode && (
              <p className="simb">
                Simulated email (no email service connected): your code is <b>{devCode}</b>
              </p>
            )}
            <div className="codes">
              {code.map((digit, k) => (
                <input
                  key={k}
                  ref={(el) => { codeRefs.current[k] = el; }}
                  className="cd"
                  data-cd={k}
                  inputMode="numeric"
                  maxLength={1}
                  autoComplete="one-time-code"
                  aria-label={`Digit ${k + 1}`}
                  value={digit}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, '').slice(-1);
                    setCode((cur) => cur.map((c, i) => (i === k ? v : c)));
                    if (v && k < 3) codeRefs.current[k + 1]?.focus();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Backspace' && !code[k] && k > 0) codeRefs.current[k - 1]?.focus();
                  }}
                  onPaste={(e) => {
                    e.preventDefault();
                    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
                    if (!pasted) return;
                    setCode([pasted[0] ?? '', pasted[1] ?? '', pasted[2] ?? '', pasted[3] ?? '']);
                    codeRefs.current[Math.min(pasted.length, 3)]?.focus();
                  }}
                />
              ))}
            </div>
            {err && <p className="aerr" role="alert">{err}</p>}
            <button className="btn abtn" disabled={busy}>{busy ? 'Checking…' : 'Verify'}</button>
            <p className="mut sm" style={{ textAlign: 'center' }}>
              Didn&apos;t get code? <button type="button" className="lnk sm" onClick={() => void resend()}>Resend</button>
            </p>
          </form>
        )}

        {step === 3 && (
          <form
            className="obf"
            onSubmit={(e) => {
              e.preventDefault();
              void submitPassword();
            }}
            noValidate
          >
            <label className="f">Password
              <div className="pww">
                <input
                  type={showPw ? 'text' : 'password'}
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                />
                <button type="button" className="eyeb" aria-label="Show or hide password" onClick={() => setShowPw((v) => !v)}>
                  <Icon name={showPw ? 'eyeoff' : 'eye'} size={18} />
                </button>
              </div>
              <em />
            </label>
            <label className="f">Confirm password
              <input
                type={showPw ? 'text' : 'password'}
                placeholder="Re-enter your password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
              />
              <em />
            </label>
            {err && <p className="aerr" role="alert">{err}</p>}
            <button className="btn abtn" disabled={busy}>{busy ? 'Creating…' : 'Sign up'}</button>
            <p className="mut sm" style={{ textAlign: 'center' }}>
              Or log in with <span className="chip">Google</span> · <span className="chip">Apple</span> — coming soon
            </p>
          </form>
        )}

        {step === 4 && (
          <form
            className="obf"
            onSubmit={(e) => {
              e.preventDefault();
              void completeAccount();
            }}
            noValidate
          >
            <label className="f">Name *
              <input id="ob_name" placeholder="First and last name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </label>
            <p className="obhint">Make sure this matches the name on your government ID</p>
            <div className="g2">
              <label className="f">Country *
                <select value={country} onChange={(e) => setCountry(e.target.value)}>
                  {['Nigeria', 'Ghana', 'Kenya', 'South Africa', 'United Kingdom', 'United States', 'Other'].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="f">Phone number *
                <input id="ob_phone" type="tel" placeholder="+234 809 *** ****" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
              </label>
            </div>
            <label className="f">Date of Birth *
              <input id="ob_dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
            </label>
            <p className="obhint">You need to be at least 18 years. Your age won&apos;t be shared with other people</p>
            <label className="f">NIN *
              <input
                id="ob_nin"
                inputMode="numeric"
                maxLength={11}
                placeholder="1234 567 8900"
                value={nin}
                onChange={(e) => setNin(e.target.value.replace(/[^\d]/g, '').slice(0, 11))}
              />
            </label>
            <p className="obhint">SMS &apos;NIN&apos; to 346 from your registered number.</p>
            <div className="escc">
              <Icon name="lock" size={20} />
              <div>
                <b>Protected</b>
                <p>
                  SIMULATED (flagged): no NIMC API is connected yet. The number is validated for
                  format only and never stored raw — only a peppered hash and the last 3 digits.
                </p>
              </div>
            </div>
            <label className="ackl" style={{ marginTop: 12 }}>
              <input id="ob_agree" type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span style={{ fontSize: 13 }}>
                By checking the box, I agree to Lewura&apos;s Terms of Service, Payments Terms of
                Service and Non-discrimination Policy and acknowledge the Privacy Policy.
              </span>
            </label>
            {err && <p className="aerr" role="alert">{err}</p>}
            <div className="rowb" style={{ marginTop: 8 }}>
              <button type="button" className="btn ghost abtn" onClick={() => router.push('/')}>Skip for now</button>
              <button className="btn abtn" disabled={busy}>{busy ? 'Saving…' : 'Continue'}</button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
