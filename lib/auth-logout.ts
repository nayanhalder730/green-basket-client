/**
 * Client-side coordination for the dashboard sign-out action.
 *
 * The actual session revocation stays in AuthProvider's `logout()`; this helper
 * only prevents duplicate submissions while a sign-out is in flight, reports a
 * meaningful error without claiming the session was revoked, and runs the
 * success redirect once the server-confirmed logout resolves.
 */

function getErrorStatus(error: unknown): number | null {
  if (!(error instanceof Error) || error.name !== "ApiRequestError") {
    return null;
  }
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" ? status : null;
}

export function getLogoutErrorMessage(error: unknown): string {
  const status = getErrorStatus(error);
  if (status === 0) {
    return "Could not reach GreenBasket to sign you out. You are still signed in — please try again.";
  }
  if (status !== null && status >= 500) {
    return "GreenBasket couldn't complete sign-out right now. You are still signed in — please try again.";
  }
  if (status === 401 || status === 403) {
    return "GreenBasket couldn't verify your session while signing out. You are still signed in here — please try again.";
  }
  return "We couldn't sign you out. You are still signed in — please try again.";
}

export interface LogoutControllerOptions {
  logout: () => Promise<void>;
  onSuccess: () => void;
  onError: (message: string) => void;
  onStart?: () => void;
  onSettled?: () => void;
}

export interface LogoutController {
  logout: () => Promise<boolean>;
  isLoggingOut: () => boolean;
}

export function createLogoutController(
  options: LogoutControllerOptions
): LogoutController {
  let inFlight: Promise<boolean> | null = null;

  const logout = (): Promise<boolean> => {
    if (inFlight) return inFlight;

    options.onStart?.();

    const attempt = Promise.resolve()
      .then(() => options.logout())
      .then(
        () => {
          options.onSuccess();
          return true;
        },
        (error: unknown) => {
          options.onError(getLogoutErrorMessage(error));
          return false;
        }
      )
      .finally(() => {
        inFlight = null;
        options.onSettled?.();
      });

    inFlight = attempt;
    return attempt;
  };

  return {
    logout,
    isLoggingOut: () => inFlight !== null,
  };
}
