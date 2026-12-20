"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";
import { authApi } from "@/lib/api";
import {
  createAuthSessionController,
  type AuthStatus,
} from "@/lib/auth-session";
import type {
  LoginPayload,
  PublicUser,
  RegisterPayload,
} from "@/lib/auth-types";

interface AuthContextValue {
  user: PublicUser | null;
  /** True only while the initial session check (including bounded retries) is running. */
  isLoading: boolean;
  /** True while login/register/logout/refresh is in flight. */
  isSubmitting: boolean;
  status: AuthStatus;
  /** Recoverable message when status is "error" (temporary verification failure). */
  sessionError: string | null;
  login: (credentials: LoginPayload) => Promise<PublicUser>;
  register: (details: RegisterPayload) => Promise<PublicUser>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<PublicUser | null>;
  /** Re-verify the session with GET /api/auth/me and update this provider's state. */
  restoreSession: () => Promise<PublicUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [controller] = useState(() =>
    createAuthSessionController({ api: authApi })
  );
  const snapshot = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getServerSnapshot
  );

  useEffect(() => {
    void controller.restoreSession();
  }, [controller]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: snapshot.user,
      isLoading: snapshot.status === "loading",
      isSubmitting: snapshot.isSubmitting,
      status: snapshot.status,
      sessionError: snapshot.sessionError,
      login: controller.login,
      register: controller.register,
      logout: controller.logout,
      refreshSession: controller.refreshSession,
      restoreSession: controller.restoreSession,
    }),
    [snapshot, controller]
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
