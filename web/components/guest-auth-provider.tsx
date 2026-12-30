"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ApiError, apiRequest } from "@/lib/api";
import type { GuestMeResponse, GuestSession } from "@/lib/guest-types";

export const GUEST_SESSION_KEY = "caelum_guest_session";

interface GuestAuthContextValue {
  session: GuestSession | null;
  me: GuestMeResponse | null;
  loading: boolean;
  verifyPin: (roomNumber: string, pin: string) => Promise<GuestSession>;
  logout: () => void;
  refreshMe: () => Promise<void>;
}

const GuestAuthContext = createContext<GuestAuthContextValue | null>(null);

export function GuestAuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<GuestSession | null>(null);
  const [me, setMe] = useState<GuestMeResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(GUEST_SESSION_KEY);
    }
    setSession(null);
    setMe(null);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("caelum:guest-logout"));
    }
  }, [clearSession]);

  const refreshMe = useCallback(async () => {
    if (typeof window === "undefined") return;
    const raw = window.localStorage.getItem(GUEST_SESSION_KEY);
    if (!raw) {
      setSession(null);
      setMe(null);
      return;
    }
    let current: GuestSession;
    try {
      current = JSON.parse(raw) as GuestSession;
    } catch {
      clearSession();
      return;
    }
    if (!current?.token || (current.expires_at && Date.parse(current.expires_at) <= Date.now())) {
      clearSession();
      return;
    }
    setSession((existing) => (existing?.token === current.token ? existing : current));
    try {
      const profile = await apiRequest<GuestMeResponse>("/api/guest/me", { token: current.token });
      setMe(profile);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
      }
    }
  }, [clearSession, logout]);

  useEffect(() => {
    let active = true;
    void refreshMe().finally(() => {
      if (active) setLoading(false);
    });
    const handleLogout = () => {
      setSession(null);
      setMe(null);
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === GUEST_SESSION_KEY) void refreshMe();
    };
    window.addEventListener("caelum:guest-logout", handleLogout);
    window.addEventListener("storage", handleStorage);
    return () => {
      active = false;
      window.removeEventListener("caelum:guest-logout", handleLogout);
      window.removeEventListener("storage", handleStorage);
    };
  }, [refreshMe]);

  useEffect(() => {
    if (!session) return;
    const check = () => {
      if (document.visibilityState === "visible") void refreshMe();
    };
    const timer = window.setInterval(check, 30000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [session, refreshMe]);

  const verifyPin = useCallback(async (roomNumber: string, pin: string) => {
    const res = await apiRequest<GuestSession>("/api/guest/verify-pin", {
      method: "POST",
      body: { room_number: roomNumber.trim(), pin: pin.trim() },
      token: null,
    });
    window.localStorage.setItem(GUEST_SESSION_KEY, JSON.stringify(res));
    setSession(res);
    try {
      const profile = await apiRequest<GuestMeResponse>("/api/guest/me", { token: res.token });
      setMe(profile);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        window.localStorage.removeItem(GUEST_SESSION_KEY);
        setSession(null);
        setMe(null);
        throw err;
      }
    }
    return res;
  }, []);

  const value = useMemo<GuestAuthContextValue>(
    () => ({
      session,
      me,
      loading,
      verifyPin,
      logout,
      refreshMe,
    }),
    [session, me, loading, verifyPin, logout, refreshMe],
  );

  return <GuestAuthContext.Provider value={value}>{children}</GuestAuthContext.Provider>;
}

export function useGuestAuth() {
  const context = useContext(GuestAuthContext);
  if (!context) throw new Error("useGuestAuth must be used within GuestAuthProvider");
  return context;
}
