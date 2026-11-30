'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useSession, useToast } from '@/lib/session';

/** Login — email + password against the backend; generic error message. */
export default function LoginPage() {
  const router = useRouter();
  const toast = useToast();
  const { refresh } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function submit(): Promise<void> {
    setErr('');
    setBusy(true);
    try {
      await api('/auth/login', { method: 'POST', body: { email, password } });
      await refresh();
      toast('Welcome back');
      router.push('/');
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not log in');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="w obpg">
      <div className="obc">
        <h1 className="obh">Welcome back</h1>
        <p className="obs">Log in to book stays and manage your trips</p>
        <form
          className="obf"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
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
          </label>
          <label className="f">Password
            <input
              type="password"
              required
              placeholder="Your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </label>
          {err && <p className="aerr" role="alert">{err}</p>}
          <button className="btn abtn" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
          <p className="mut sm" style={{ textAlign: 'center' }}>
            New here? <a className="lnk" href="/signup">Create an account</a>
          </p>
          <div className="bx2" style={{ marginTop: 14 }}>
            <b>Demo accounts (seeded)</b>
            <p className="mut sm">
              Guest: <code>demo.guest@lewura.test</code> · Host: <code>demo.host@lewura.test</code>{' '}
              — password <code>LewuraDemo123!</code>
            </p>
          </div>
        </form>
      </div>
    </section>
  );
}
