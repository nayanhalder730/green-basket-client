import test from "node:test";
import assert from "node:assert/strict";

import { ApiRequestError } from "../lib/api.ts";
import {
  createAuthSessionController,
  getSessionErrorMessage,
  isConfirmedAuthFailure,
  isTransientAuthFailure,
} from "../lib/auth-session.ts";

function makeUser(overrides = {}) {
  return {
    id: "507f1f77bcf86cd799439011",
    name: "Jane Doe",
    email: "jane@example.com",
    authProvider: "local",
    avatarUrl: null,
    phone: null,
    role: "customer",
    isActive: true,
    assignedStoreId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function networkError() {
  return new ApiRequestError(
    "Cannot reach GreenBasket. Check your connection and try again.",
    0
  );
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/**
 * Builds a controller around a fake auth API. Delays are captured instead of
 * waited on, so retry behaviour is asserted deterministically and quickly.
 */
function createHarness(handlers = {}) {
  const calls = { getMe: 0, refresh: 0, login: 0, register: 0, logout: 0 };
  const sleeps = [];
  const snapshots = [];

  const api = {
    async getMe() {
      calls.getMe += 1;
      if (handlers.getMe) return handlers.getMe(calls.getMe);
      return { user: makeUser() };
    },
    async refresh() {
      calls.refresh += 1;
      if (handlers.refresh) return handlers.refresh(calls.refresh);
      return { user: makeUser() };
    },
    async login(payload) {
      calls.login += 1;
      if (handlers.login) return handlers.login(payload, calls.login);
      return { user: makeUser() };
    },
    async register(payload) {
      calls.register += 1;
      if (handlers.register) return handlers.register(payload, calls.register);
      return { user: makeUser() };
    },
    async logout() {
      calls.logout += 1;
      if (handlers.logout) return handlers.logout(calls.logout);
      return undefined;
    },
  };

  const controller = createAuthSessionController({
    api,
    restoreRetryDelaysMs: handlers.retryDelays ?? [10, 20],
    sleep: async (ms) => {
      sleeps.push(ms);
    },
  });
  controller.subscribe(() => {
    snapshots.push(controller.getSnapshot());
  });

  return { controller, calls, sleeps, snapshots };
}

test("error classification separates confirmed auth refusal from temporary failures", () => {
  assert.equal(isConfirmedAuthFailure(new ApiRequestError("unauthorized", 401)), true);
  assert.equal(isConfirmedAuthFailure(new ApiRequestError("forbidden", 403)), true);
  assert.equal(isConfirmedAuthFailure(new ApiRequestError("server down", 500)), false);
  assert.equal(isConfirmedAuthFailure(networkError()), false);

  assert.equal(isTransientAuthFailure(networkError()), true);
  assert.equal(isTransientAuthFailure(new ApiRequestError("unavailable", 502)), true);
  assert.equal(isTransientAuthFailure(new ApiRequestError("timeout", 408)), true);
  assert.equal(isTransientAuthFailure(new ApiRequestError("rate limited", 429)), true);
  assert.equal(isTransientAuthFailure(new ApiRequestError("unauthorized", 401)), false);
  assert.equal(isTransientAuthFailure(new ApiRequestError("bad request", 400)), false);
  assert.equal(isTransientAuthFailure(new Error("unexpected")), false);

  assert.match(getSessionErrorMessage(networkError()), /connection/i);
  assert.match(getSessionErrorMessage(new ApiRequestError("down", 503)), /temporarily unavailable/i);
});

test("a failed login preserves an existing authenticated session", async () => {
  const user = makeUser({ id: "user-a", name: "Alex" });
  const loginError = new ApiRequestError("Invalid email or password.", 401);
  const harness = createHarness({
    getMe: () => ({ user }),
    login: () => {
      throw loginError;
    },
  });

  await harness.controller.restoreSession();
  assert.equal(harness.controller.getSnapshot().status, "authenticated");

  await assert.rejects(
    () =>
      harness.controller.login({
        email: "alex@example.com",
        password: "wrong-password",
      }),
    (error) => error === loginError
  );

  const snapshot = harness.controller.getSnapshot();
  assert.equal(snapshot.status, "authenticated");
  assert.equal(snapshot.user, user);
  assert.equal(snapshot.sessionError, null);
  assert.equal(snapshot.isSubmitting, false);

  const afterAuthenticated = harness.snapshots.slice(
    harness.snapshots.findIndex((entry) => entry.status === "authenticated")
  );
  assert.ok(afterAuthenticated.length > 0);
  for (const entry of afterAuthenticated) {
    assert.equal(entry.status, "authenticated");
    assert.equal(entry.user, user);
  }
  assert.equal(harness.calls.logout, 0);
});

test("initial restore retries a temporary network failure and then authenticates", async () => {
  const user = makeUser();
  const harness = createHarness({
    getMe(attempt) {
      if (attempt <= 2) throw networkError();
      return { user };
    },
  });

  const restored = await harness.controller.restoreSession();

  assert.deepEqual(restored, user);
  const snapshot = harness.controller.getSnapshot();
  assert.equal(snapshot.status, "authenticated");
  assert.equal(snapshot.user, user);
  assert.equal(snapshot.sessionError, null);
  assert.equal(harness.calls.getMe, 3);
  assert.deepEqual(harness.sleeps, [10, 20]);
  assert.equal(
    harness.snapshots.some((entry) => entry.status === "unauthenticated"),
    false,
    "a temporary network failure must never mark the user as unauthenticated"
  );
});

test("exhausted network retries enter a recoverable error state that a manual retry can clear", async () => {
  const user = makeUser();
  let offline = true;
  const harness = createHarness({
    getMe() {
      if (offline) throw networkError();
      return { user };
    },
  });

  const firstResult = await harness.controller.restoreSession();

  assert.equal(firstResult, null);
  let snapshot = harness.controller.getSnapshot();
  assert.equal(snapshot.status, "error");
  assert.equal(snapshot.user, null);
  assert.equal(snapshot.isSubmitting, false);
  assert.match(snapshot.sessionError ?? "", /connection/i);
  assert.equal(harness.calls.getMe, 3, "initial attempt plus two bounded retries");
  assert.deepEqual(harness.sleeps, [10, 20]);
  assert.equal(
    harness.snapshots.some((entry) => entry.status === "unauthenticated"),
    false,
    "exhausted temporary failures must not become an unauthenticated state"
  );

  offline = false;
  const retryResult = await harness.controller.restoreSession();

  assert.deepEqual(retryResult, user);
  snapshot = harness.controller.getSnapshot();
  assert.equal(snapshot.status, "authenticated");
  assert.equal(snapshot.user, user);
  assert.equal(snapshot.sessionError, null);
  assert.equal(harness.calls.getMe, 4);
});

test("initial restore treats a 5xx response as temporary and ends in a recoverable error, not unauthenticated", async () => {
  const harness = createHarness({
    getMe() {
      throw new ApiRequestError("Request failed with status 503.", 503);
    },
  });

  const restored = await harness.controller.restoreSession();

  assert.equal(restored, null);
  const snapshot = harness.controller.getSnapshot();
  assert.equal(snapshot.status, "error");
  assert.equal(snapshot.user, null);
  assert.match(snapshot.sessionError ?? "", /temporarily unavailable/i);
  assert.equal(harness.calls.getMe, 3);
  assert.deepEqual(harness.sleeps, [10, 20]);
  assert.equal(harness.calls.refresh, 0);
  assert.equal(
    harness.snapshots.some((entry) => entry.status === "unauthenticated"),
    false
  );
});

test("restore recovers after a single 5xx response", async () => {
  const user = makeUser();
  const harness = createHarness({
    getMe(attempt) {
      if (attempt === 1) {
        throw new ApiRequestError("Request failed with status 500.", 500);
      }
      return { user };
    },
  });

  const restored = await harness.controller.restoreSession();

  assert.deepEqual(restored, user);
  const snapshot = harness.controller.getSnapshot();
  assert.equal(snapshot.status, "authenticated");
  assert.equal(snapshot.user, user);
  assert.equal(harness.calls.getMe, 2);
  assert.deepEqual(harness.sleeps, [10]);
});

test("a confirmed 401 failure during restore marks the session unauthenticated", async () => {
  const harness = createHarness({
    getMe() {
      throw new ApiRequestError("Unauthorized: access token required.", 401);
    },
    refresh() {
      throw new ApiRequestError(
        "Unauthorized: invalid or expired refresh token.",
        401
      );
    },
  });

  const restored = await harness.controller.restoreSession();

  assert.equal(restored, null);
  const snapshot = harness.controller.getSnapshot();
  assert.equal(snapshot.status, "unauthenticated");
  assert.equal(snapshot.user, null);
  assert.equal(snapshot.sessionError, null);
  assert.equal(snapshot.isSubmitting, false);
  assert.equal(harness.calls.getMe, 1);
  assert.equal(harness.calls.refresh, 1);
  assert.deepEqual(harness.sleeps, [], "confirmed auth failures must not retry");
});

test("a 401 from /me rotates the refresh token once and authenticates", async () => {
  const refreshedUser = makeUser({ id: "user-refreshed" });
  const harness = createHarness({
    getMe() {
      throw new ApiRequestError("Unauthorized: invalid or expired access token.", 401);
    },
    refresh() {
      return { user: refreshedUser };
    },
  });

  const restored = await harness.controller.restoreSession();

  assert.deepEqual(restored, refreshedUser);
  const snapshot = harness.controller.getSnapshot();
  assert.equal(snapshot.status, "authenticated");
  assert.equal(snapshot.user, refreshedUser);
  assert.equal(harness.calls.getMe, 1);
  assert.equal(harness.calls.refresh, 1);
  assert.deepEqual(harness.sleeps, []);
});

test("a temporary network failure while refreshing after a 401 is retried, not treated as logout", async () => {
  const user = makeUser();
  const harness = createHarness({
    getMe() {
      throw new ApiRequestError("Unauthorized: access token expired.", 401);
    },
    refresh(attempt) {
      if (attempt === 1) throw networkError();
      return { user };
    },
    retryDelays: [10],
  });

  const restored = await harness.controller.restoreSession();

  assert.deepEqual(restored, user);
  const snapshot = harness.controller.getSnapshot();
  assert.equal(snapshot.status, "authenticated");
  assert.equal(snapshot.user, user);
  assert.equal(harness.calls.getMe, 2);
  assert.equal(harness.calls.refresh, 2);
  assert.deepEqual(harness.sleeps, [10]);
  assert.equal(
    harness.snapshots.some((entry) => entry.status === "unauthenticated"),
    false
  );
});

test("a failed logout API call preserves the session and surfaces the error", async () => {
  const user = makeUser();
  const logoutError = new ApiRequestError(
    "Request failed with status 503.",
    503
  );
  const harness = createHarness({
    getMe: () => ({ user }),
    logout() {
      throw logoutError;
    },
  });

  await harness.controller.restoreSession();
  const getMeCallsBeforeLogout = harness.calls.getMe;

  await assert.rejects(
    () => harness.controller.logout(),
    (error) => error === logoutError
  );

  const snapshot = harness.controller.getSnapshot();
  assert.equal(snapshot.status, "authenticated");
  assert.equal(snapshot.user, user);
  assert.equal(snapshot.isSubmitting, false);
  assert.equal(harness.calls.logout, 1);
  assert.equal(
    harness.calls.getMe,
    getMeCallsBeforeLogout,
    "a failed logout must not trigger automatic session restoration"
  );
  assert.equal(
    harness.snapshots.some((entry) => entry.status === "unauthenticated"),
    false,
    "the client must not claim the session was revoked while the server may still hold it"
  );
});

test("successful logout clears the client session after server confirmation", async () => {
  const user = makeUser();
  const harness = createHarness({
    getMe: () => ({ user }),
  });

  await harness.controller.restoreSession();
  await harness.controller.logout();

  const snapshot = harness.controller.getSnapshot();
  assert.equal(snapshot.status, "unauthenticated");
  assert.equal(snapshot.user, null);
  assert.equal(snapshot.sessionError, null);
  assert.equal(snapshot.isSubmitting, false);
  assert.equal(harness.calls.logout, 1);
  assert.equal(harness.calls.getMe, 1, "logout must not trigger restore");
});

test("a restore that finishes after logout cannot re-authenticate the client", async () => {
  const pendingMe = deferred();
  const user = makeUser();
  const harness = createHarness({
    getMe: () => pendingMe.promise,
  });

  const restorePromise = harness.controller.restoreSession();
  await Promise.resolve();
  assert.equal(harness.calls.getMe, 1);

  await harness.controller.logout();
  assert.equal(harness.controller.getSnapshot().status, "unauthenticated");

  pendingMe.resolve({ user });
  const restored = await restorePromise;

  assert.equal(restored, null);
  const snapshot = harness.controller.getSnapshot();
  assert.equal(snapshot.status, "unauthenticated");
  assert.equal(snapshot.user, null);
  assert.equal(harness.calls.getMe, 1);
});

test("concurrent restoreSession calls share a single verification request", async () => {
  const pendingMe = deferred();
  const user = makeUser();
  const harness = createHarness({
    getMe: () => pendingMe.promise,
  });

  const first = harness.controller.restoreSession();
  const second = harness.controller.restoreSession();
  assert.equal(harness.calls.getMe, 1);

  pendingMe.resolve({ user });
  const [firstResult, secondResult] = await Promise.all([first, second]);

  assert.equal(firstResult, user);
  assert.equal(secondResult, user);
  assert.equal(harness.calls.getMe, 1);
  assert.equal(harness.controller.getSnapshot().status, "authenticated");
});

test("a failed login does not change an unauthenticated state into anything else", async () => {
  const harness = createHarness({
    getMe() {
      throw new ApiRequestError("Unauthorized: refresh token missing.", 401);
    },
    refresh() {
      throw new ApiRequestError("Unauthorized: refresh token missing.", 401);
    },
    login() {
      throw new ApiRequestError("Invalid email or password.", 401);
    },
  });

  await harness.controller.restoreSession();
  assert.equal(harness.controller.getSnapshot().status, "unauthenticated");

  await assert.rejects(() =>
    harness.controller.login({ email: "jane@example.com", password: "bad" })
  );

  const snapshot = harness.controller.getSnapshot();
  assert.equal(snapshot.status, "unauthenticated");
  assert.equal(snapshot.user, null);
  assert.equal(snapshot.isSubmitting, false);
});
