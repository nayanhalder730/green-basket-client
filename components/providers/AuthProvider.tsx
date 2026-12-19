"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { ApiRequestError, authApi } from "@/lib/api";
import type {
  LoginPayload,
  PublicUser,
  RegisterPayload,
} from "@/lib/auth-types";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  user: PublicUser | null;
  /** True only while the initial session check is running. */
  isLoading: boolean;
  /** True while login/register/logout/refresh is in flight. */
  isSubmitting: boolean;
  status: AuthStatus;
  login: (credentials: LoginPayload) => Promise<PublicUser>;
  register: (details: RegisterPayload) => Promise<PublicUser>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<PublicUser | null>;
  /** Re-verify the session with GET /api/auth/me and update this provider's state. */
  restoreSession: () => Promise<PublicUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const refreshPromiseRef = useRef<Promise<PublicUser | null> | null>(null);
  const restorePromiseRef = useRef<Promise<PublicUser | null> | null>(null);

  // Rotate the refresh token once, even if several components ask at the same time.
  const refreshSession = useCallback(async () => {
    if (refreshPromiseRef.current) return refreshPromiseRef.current;
    setIsSubmitting(true);

    const attempt = (async () => {
      try {
        const data = await authApi.refresh();
        setUser(data.user);
        setStatus("authenticated");
        return data.user;
      } catch {
        setUser(null);
        setStatus("unauthenticated");
        return null;
      }
    })();

    refreshPromiseRef.current = attempt;
    try {
      return await attempt;
    } finally {
      refreshPromiseRef.current = null;
      setIsSubmitting(false);
    }
  }, []);

  // Access tokens live in HTTP-only cookies, so the browser cannot read them.
  // Asking /api/auth/me is the only way to restore a session (e.g. after a reload
  // or after the Google OAuth redirect). An expired access token is handled by
  // the existing refresh endpoint, never by client-side token storage.
  const restoreSession = useCallback(async () => {
    if (restorePromiseRef.current) return restorePromiseRef.current;

    const attempt = (async () => {
      try {
        const data = await authApi.getMe();
        setUser(data.user);
        setStatus("authenticated");
        return data.user;
      } catch (error) {
        if (error instanceof ApiRequestError && error.status === 401) {
          const refreshed = await refreshSession();
          if (refreshed) return refreshed;
        }
        setUser(null);
        setStatus("unauthenticated");
        return null;
      }
    })();

    restorePromiseRef.current = attempt;
    try {
      return await attempt;
    } finally {
      restorePromiseRef.current = null;
    }
  }, [refreshSession]);

  useEffect(() => {
    // Defer to a microtask so the initial state update does not happen
    // synchronously inside the effect body.
    void Promise.resolve().then(restoreSession);
  }, [restoreSession]);

  const login = useCallback(async (credentials: LoginPayload) => {
    setIsSubmitting(true);
    try {
      const data = await authApi.login(credentials);
      setUser(data.user);
      setStatus("authenticated");
      return data.user;
    } catch (error) {
      setUser(null);
      setStatus("unauthenticated");
      throw error;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const register = useCallback(async (details: RegisterPayload) => {
    setIsSubmitting(true);
    try {
      // The backend registers the account but does not log it in, so the
      // current session state is intentionally left untouched here.
      const data = await authApi.register(details);
      return data.user;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setIsSubmitting(true);
    try {
      await authApi.logout();
    } finally {
      // Always drop the local user, even if the request failed, so the UI
      // never keeps showing an account the user asked to sign out of.
      setUser(null);
      setStatus("unauthenticated");
      setIsSubmitting(false);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading: status === "loading",
      isSubmitting,
      status,
      login,
      register,
      logout,
      refreshSession,
      restoreSession,
    }),
    [user, status, isSubmitting, login, register, logout, refreshSession, restoreSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider.");
  }
  return context;
}
