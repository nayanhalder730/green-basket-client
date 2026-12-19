"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import { authApi } from "@/lib/api";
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
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Access tokens live in HTTP-only cookies, so the browser cannot read them.
  // Asking /api/auth/me on first mount is how we restore a session after a reload.
  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      try {
        const data = await authApi.getMe();
        if (isMounted) {
          setUser(data.user);
          setStatus("authenticated");
        }
      } catch {
        // No valid cookie (or the API is offline): start as a signed-out visitor.
        if (isMounted) {
          setUser(null);
          setStatus("unauthenticated");
        }
      }
    }

    void restoreSession();
    return () => {
      isMounted = false;
    };
  }, []);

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

  const refreshSession = useCallback(async () => {
    setIsSubmitting(true);
    try {
      const data = await authApi.refresh();
      setUser(data.user);
      setStatus("authenticated");
      return data.user;
    } catch {
      setUser(null);
      setStatus("unauthenticated");
      return null;
    } finally {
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
    }),
    [user, status, isSubmitting, login, register, logout, refreshSession]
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
