"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiFetch, clearSession, jsonBody, readSession, saveSession } from "@/lib/api/client";
import type { ApiSession, ApiUser } from "@/lib/api/types";

export interface SignedInUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
}

interface AuthContextValue {
  user: SignedInUser | null;
  isLoading: boolean;
  isSignedIn: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  acceptSession: (session: ApiSession) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeUser(user: ApiUser): SignedInUser {
  const metadata = user.user_metadata || {};
  const firstName = user.first_name || String(metadata.first_name || "");
  const lastName = user.last_name || String(metadata.last_name || "");
  const fullName = String(metadata.full_name || metadata.name || "");
  const nameParts = fullName.trim().split(/\s+/).filter(Boolean);

  return {
    id: user.id,
    email: user.email,
    firstName: firstName || nameParts[0] || "",
    lastName: lastName || nameParts.slice(1).join(" "),
    role: user.role || String(user.app_metadata?.role || metadata.role || "user"),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SignedInUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const acceptSession = useCallback((session: ApiSession) => {
    saveSession(session);
    setUser(normalizeUser(session.user));
  }, []);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const stored = readSession();
        const headers: HeadersInit = stored?.access_token
          ? { authorization: "Bearer " + stored.access_token }
          : {};

        const response = await fetch("/api/auth/v1/whoami", {
          credentials: "include",
          headers,
          cache: "no-store",
        });

        if (response.ok) {
          const session = (await response.json()) as ApiSession;
          if (active) acceptSession(session);
          return;
        }

        if (stored?.refresh_token) {
          const refreshed = await apiFetch<ApiSession>(
            "/api/auth/v1/token?grant_type=refresh_token",
            jsonBody("POST", { refresh_token: stored.refresh_token }),
          );
          if (active) acceptSession(refreshed);
          return;
        }

        clearSession();
        if (active) setUser(null);
      } catch {
        // A temporary API outage should not prevent the public website opening.
        const stored = readSession();
        if (!stored?.access_token) clearSession();
        if (active) setUser(null);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void restoreSession();
    return () => {
      active = false;
    };
  }, [acceptSession]);

  const signIn = useCallback(async (email: string, password: string) => {
    const session = await apiFetch<ApiSession>(
      "/api/auth/v1/token?grant_type=password",
      jsonBody("POST", { email: email.trim().toLowerCase(), password }),
    );
    acceptSession(session);
  }, [acceptSession]);

  const signOut = useCallback(async () => {
    try {
      await apiFetch<unknown>("/api/auth/v1/logout", { method: "POST" });
    } finally {
      clearSession();
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, isLoading, isSignedIn: Boolean(user), signIn, acceptSession, signOut }),
    [user, isLoading, signIn, acceptSession, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
