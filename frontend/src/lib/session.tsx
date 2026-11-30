/**
 * Session + toast contexts. The session mirrors the backend's /auth/me
 * response; the toast gives pages the prototype's feedback pattern
 * (small bottom-centre confirmation) without any external dependency.
 */

'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api';

export type SessionUser = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  ninVerified: boolean;
};

type SessionContext = {
  user: SessionUser | null;
  loading: boolean;
  refresh: () => Promise<void>;
  setUser: (user: SessionUser | null) => void;
};

const SessionCtx = createContext<SessionContext>({
  user: null,
  loading: true,
  refresh: async () => {},
  setUser: () => {},
});

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await api<{ user: SessionUser }>('/auth/me');
      setUser(res.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return <SessionCtx.Provider value={{ user, loading, refresh, setUser }}>{children}</SessionCtx.Provider>;
}

export const useSession = () => useContext(SessionCtx);

// ── Toast ─────────────────────────────────────────────────────────────────
type PushToast = (msg: string, kind?: 'ok' | 'err') => void;

const ToastCtx = createContext<PushToast>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<{ msg: string; kind: 'ok' | 'err' } | null>(null);

  const push = useCallback<PushToast>((msg, kind = 'ok') => {
    setToast({ msg, kind });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  return (
    <ToastCtx.Provider value={push}>
      {children}
      {toast && (
        <div className={`toast ${toast.kind === 'err' ? 'terr' : ''}`} role="status">
          {toast.msg}
        </div>
      )}
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
