import type {
  LoginPayload,
  PublicUser,
  RegisterPayload,
  UserResponseData,
} from "./auth-types";

export type AuthStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "error";

export interface AuthSnapshot {
  user: PublicUser | null;
  status: AuthStatus;
  /** Recoverable message when verification failed for a temporary reason. */
  sessionError: string | null;
  isSubmitting: boolean;
}

export interface AuthSessionApi {
  getMe: () => Promise<UserResponseData>;
  login: (payload: LoginPayload) => Promise<UserResponseData>;
  register: (details: RegisterPayload) => Promise<UserResponseData>;
  refresh: () => Promise<UserResponseData>;
  logout: () => Promise<void>;
}

export interface AuthSessionControllerOptions {
  api: AuthSessionApi;
  /**
   * Delays between bounded session-restore attempts. The default performs the
   * initial check plus two retries; retries are never unbounded.
   */
  restoreRetryDelaysMs?: readonly number[];
  /** Injectable for tests; defaults to a setTimeout-based sleep. */
  sleep?: (ms: number) => Promise<void>;
}

export interface AuthSessionController {
  getSnapshot: () => AuthSnapshot;
  getServerSnapshot: () => AuthSnapshot;
  subscribe: (listener: () => void) => () => void;
  login: (credentials: LoginPayload) => Promise<PublicUser>;
  register: (details: RegisterPayload) => Promise<PublicUser>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<PublicUser | null>;
  restoreSession: () => Promise<PublicUser | null>;
}

export const DEFAULT_RESTORE_RETRY_DELAYS_MS: readonly number[] = [250, 750];

const NETWORK_ERROR_MESSAGE =
  "Cannot reach GreenBasket right now. Check your connection and try again.";
const SERVER_ERROR_MESSAGE =
  "GreenBasket is temporarily unavailable. Please try again shortly.";
const GENERIC_SESSION_ERROR_MESSAGE =
  "We couldn't verify your session right now. Please try again.";

type RefreshOutcome =
  | { kind: "ok"; user: PublicUser }
  | { kind: "unauthenticated" }
  | { kind: "transient"; error: unknown }
  | { kind: "failed"; error: unknown }
  | { kind: "stale" };

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function getApiStatus(error: unknown): number | null {
  if (!(error instanceof Error) || error.name !== "ApiRequestError") {
    return null;
  }
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" ? status : null;
}

/**
 * Only a definitive server authentication/authorization refusal counts as a
 * confirmed unauthenticated state (401 invalid/expired credentials, or 403 for
 * a deactivated account). Network failures and 5xx responses never do.
 */
export function isConfirmedAuthFailure(error: unknown): boolean {
  const status = getApiStatus(error);
  return status === 401 || status === 403;
}

/**
 * Temporary failures that are worth retrying a bounded number of times:
 * network failures (status 0), timeouts/rate limits, and server 5xx errors.
 */
export function isTransientAuthFailure(error: unknown): boolean {
  const status = getApiStatus(error);
  if (status === null) return false;
  return status === 0 || status === 408 || status === 429 || status >= 500;
}

export function getSessionErrorMessage(error: unknown): string {
  const status = getApiStatus(error);
  if (status === 0) return NETWORK_ERROR_MESSAGE;
  if (status !== null && status >= 500) return SERVER_ERROR_MESSAGE;
  return GENERIC_SESSION_ERROR_MESSAGE;
}

export function createAuthSessionController(
  options: AuthSessionControllerOptions
): AuthSessionController {
  const { api } = options;
  const retryDelays = [
    ...(options.restoreRetryDelaysMs ?? DEFAULT_RESTORE_RETRY_DELAYS_MS),
  ];
  const sleep = options.sleep ?? defaultSleep;

  const initialSnapshot: AuthSnapshot = {
    user: null,
    status: "loading",
    sessionError: null,
    isSubmitting: false,
  };

  let snapshot: AuthSnapshot = initialSnapshot;
  let authEpoch = 0;
  let submissionCount = 0;
  let refreshPromise: Promise<RefreshOutcome> | null = null;
  let restorePromise: Promise<PublicUser | null> | null = null;
  const listeners = new Set<() => void>();

  function emit() {
    for (const listener of [...listeners]) {
      listener();
    }
  }

  function update(patch: Partial<AuthSnapshot>) {
    snapshot = { ...snapshot, ...patch };
    emit();
  }

  function beginSubmission() {
    submissionCount += 1;
    if (submissionCount === 1) update({ isSubmitting: true });
  }

  function endSubmission() {
    submissionCount = Math.max(0, submissionCount - 1);
    if (submissionCount === 0) update({ isSubmitting: false });
  }

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const getSnapshot = () => snapshot;
  const getServerSnapshot = () => initialSnapshot;

  function startRefresh(epochAtStart: number): Promise<RefreshOutcome> {
    if (refreshPromise) return refreshPromise;

    beginSubmission();
    const attempt = (async (): Promise<RefreshOutcome> => {
      try {
        const data = await api.refresh();
        if (epochAtStart !== authEpoch) return { kind: "stale" };
        update({
          user: data.user,
          status: "authenticated",
          sessionError: null,
        });
        return { kind: "ok", user: data.user };
      } catch (error) {
        if (epochAtStart !== authEpoch) return { kind: "stale" };
        if (isConfirmedAuthFailure(error)) {
          update({
            user: null,
            status: "unauthenticated",
            sessionError: null,
          });
          return { kind: "unauthenticated" };
        }
        if (isTransientAuthFailure(error)) {
          return { kind: "transient", error };
        }
        return { kind: "failed", error };
      } finally {
        endSubmission();
      }
    })();

    const tracked = attempt.finally(() => {
      refreshPromise = null;
    });
    refreshPromise = tracked;
    return tracked;
  }

  const refreshSession = async (): Promise<PublicUser | null> => {
    const epochAtStart = authEpoch;
    const outcome = await startRefresh(epochAtStart);

    if (outcome.kind === "ok") return outcome.user;

    if (
      (outcome.kind === "transient" || outcome.kind === "failed") &&
      restorePromise === null &&
      snapshot.status !== "authenticated"
    ) {
      update({
        status: "error",
        sessionError: getSessionErrorMessage(outcome.error),
      });
    }

    return null;
  };

  const restoreSession = async (): Promise<PublicUser | null> => {
    if (restorePromise) return restorePromise;

    const epochAtStart = authEpoch;
    if (snapshot.status === "error") {
      update({ status: "loading", sessionError: null });
    }

    const attempt = (async (): Promise<PublicUser | null> => {
      const maxAttempts = retryDelays.length + 1;
      let lastTransientError: unknown = null;

      for (let attemptIndex = 0; attemptIndex < maxAttempts; attemptIndex += 1) {
        if (epochAtStart !== authEpoch) return null;

        try {
          const data = await api.getMe();
          if (epochAtStart !== authEpoch) return null;
          update({
            user: data.user,
            status: "authenticated",
            sessionError: null,
          });
          return data.user;
        } catch (error) {
          if (epochAtStart !== authEpoch) return null;

          if (isConfirmedAuthFailure(error)) {
            if (getApiStatus(error) === 401) {
              // The short-lived access token may have expired; rotate it once
              // through the refresh endpoint before giving up.
              const outcome = await startRefresh(epochAtStart);
              if (outcome.kind === "ok") return outcome.user;
              if (outcome.kind === "stale") return null;
              if (outcome.kind === "unauthenticated") return null;
              if (outcome.kind === "failed") {
                if (epochAtStart !== authEpoch) return null;
                update({
                  status: "error",
                  sessionError: getSessionErrorMessage(outcome.error),
                });
                return null;
              }
              // Temporary failure during refresh: retry the whole cycle.
              lastTransientError = outcome.error;
            } else {
              // 403 (for example a deactivated account) is a confirmed server
              // refusal, so the client session is genuinely not valid.
              update({
                user: null,
                status: "unauthenticated",
                sessionError: null,
              });
              return null;
            }
          } else if (isTransientAuthFailure(error)) {
            lastTransientError = error;
          } else {
            update({
              status: "error",
              sessionError: getSessionErrorMessage(error),
            });
            return null;
          }
        }

        const hasAnotherAttempt = attemptIndex < maxAttempts - 1;
        if (hasAnotherAttempt) {
          await sleep(retryDelays[attemptIndex] ?? 0);
          if (epochAtStart !== authEpoch) return null;
        }
      }

      if (epochAtStart !== authEpoch) return null;
      update({
        status: "error",
        sessionError: getSessionErrorMessage(lastTransientError),
      });
      return null;
    })();

    const tracked = attempt.finally(() => {
      restorePromise = null;
    });
    restorePromise = tracked;
    return tracked;
  };

  const login = async (credentials: LoginPayload): Promise<PublicUser> => {
    const epochAtStart = authEpoch;
    beginSubmission();
    try {
      const data = await api.login(credentials);
      if (epochAtStart !== authEpoch) {
        throw new Error(
          "Sign-in was interrupted by another account action. Please try again."
        );
      }
      // Only a successful login changes the session. A failed login leaves any
      // existing authenticated state, user and cookies untouched.
      authEpoch += 1;
      update({
        user: data.user,
        status: "authenticated",
        sessionError: null,
      });
      return data.user;
    } finally {
      endSubmission();
    }
  };

  const register = async (details: RegisterPayload): Promise<PublicUser> => {
    beginSubmission();
    try {
      // The backend registers the account but does not log it in, so the
      // current session state is intentionally left untouched here.
      const data = await api.register(details);
      return data.user;
    } finally {
      endSubmission();
    }
  };

  const logout = async (): Promise<void> => {
    beginSubmission();
    try {
      // Only clear local auth state after the server confirms the logout. If
      // this request fails, the server session may still be valid, so the
      // current client state is preserved and the error is propagated instead
      // of claiming the session was revoked or triggering auto re-login.
      await api.logout();
      authEpoch += 1;
      update({
        user: null,
        status: "unauthenticated",
        sessionError: null,
      });
    } finally {
      endSubmission();
    }
  };

  return {
    getSnapshot,
    getServerSnapshot,
    subscribe,
    login,
    register,
    logout,
    refreshSession,
    restoreSession,
  };
}
