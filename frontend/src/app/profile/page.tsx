'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { fd } from '@/lib/format';
import { useSession, useToast } from '@/lib/session';

type ProfileUser = {
  email: string; firstName: string | null; lastName: string | null; country: string | null;
  phone: string | null; dob: string | null; ninLast3: string | null; ninVerified: boolean;
};

/** Profile — account details + NIN status; edit is SIMULATED NIN (flagged). */
export default function ProfilePage() {
  const toast = useToast();
  const { user, loading, refresh } = useSession();
  const [profile, setProfile] = useState<ProfileUser | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    api<{ user: ProfileUser }>('/auth/me')
      .then((res) => alive && setProfile(res.user))
      .catch(() => {});
    return () => { alive = false; };
  }, [user]);

  async function save(): Promise<void> {
    setBusy(true);
    try {
      // Partial update — only the phone number is written here. The NIN and
      // other identity fields are collected (and verified) in the signup flow.
      await api('/auth/me', { method: 'PATCH', body: { phone } });
      await refresh();
      toast('Profile updated');
      setEditing(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save', 'err');
    } finally {
      setBusy(false);
    }
  }

  if (!loading && !user) {
    return (
      <section className="w" style={{ padding: 40 }}>
        <p className="mut">Log in to see your profile.</p>
        <Link className="btn" href="/login">Log in</Link>
      </section>
    );
  }

  return (
    <section className="w" style={{ paddingTop: 24, maxWidth: 720 }}>
      <h1 className="h1s">Profile</h1>
      <div className="bx2" style={{ marginTop: 16 }}>
        <h2>Account</h2>
        <div className="kv">
          <span>Signed in as</span><b>{user?.email}</b>
          <span>Name</span><b>{profile ? `${profile.firstName ?? ''} ${profile.lastName ?? ''}`.trim() || '—' : '…'}</b>
          <span>Country</span><b>{profile?.country ?? '—'}</b>
          <span>Phone</span>
          <b>
            {editing ? (
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={profile?.phone ?? ''} />
            ) : (
              profile?.phone ?? '—'
            )}
          </b>
          <span>Date of birth</span><b>{profile?.dob ? fd(profile.dob) : '—'}</b>
          <span>NIN</span>
          <b>
            {profile?.ninVerified
              ? <span className="chip cok">Verified ••• {profile.ninLast3}</span>
              : <span className="chip cwt">Not verified</span>}
          </b>
        </div>
        <p className="mut sm">
          SIMULATED (flagged): NIN "verification" is a format check only — no NIMC API is connected.
          The raw number is never stored; only a peppered hash and the last 3 digits.
        </p>
        <div className="rowb" style={{ marginTop: 12 }}>
          {!editing ? (
            <button className="btn ghost" onClick={() => { setPhone(profile?.phone ?? ''); setEditing(true); }}>
              Edit phone
            </button>
          ) : (
            <>
              <button className="btn ghost" onClick={() => setEditing(false)}>Cancel</button>
              <button className="btn" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save'}</button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
