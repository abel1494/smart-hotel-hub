"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { clearSessionStorage, loginRequest, readSession, SESSION_KEY } from "@/lib/api";
import type { AuthSession, StaffUser } from "@/lib/types";

interface AuthContextValue {
  session: AuthSession | null;
  user: StaffUser | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<StaffUser>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSession(readSession());
    setLoading(false);

    const handleLogout = () => setSession(null);
    const handleStorage = (event: StorageEvent) => {
      if (event.key === SESSION_KEY) setSession(readSession());
    };
    window.addEventListener("caelum:logout", handleLogout);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("caelum:logout", handleLogout);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await loginRequest(email, password);
    const next: AuthSession = {
      token: response.token,
      expires_at: response.expires_at,
      user: response.user,
    };
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    setSession(next);
    return response.user;
  }, []);

  const logout = useCallback(() => {
    clearSessionStorage();
    setSession(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      token: session?.token ?? null,
      loading,
      login,
      logout,
    }),
    [session, loading, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
