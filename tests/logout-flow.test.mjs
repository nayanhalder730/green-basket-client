import test from "node:test";
import assert from "node:assert/strict";

import { ApiRequestError } from "../lib/api.ts";
import { createLogoutController, getLogoutErrorMessage } from "../lib/auth-logout.ts";
import { createAuthSessionController } from "../lib/auth-session.ts";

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

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createSession(handlers = {}) {
  const calls = { getMe: 0, logout: 0 };
  const user = handlers.user ?? makeUser();

  const session = createAuthSessionController({
    api: {
      async getMe() {
        calls.getMe += 1;
        return { user };
      },
      async refresh() {
        return { user };
      },
      async login() {
        return { user };
      },
      async register() {
        return { user };
      },
      async logout() {
        calls.logout += 1;
        if (handlers.logout) return handlers.logout();
        return undefined;
      },
    },
    restoreRetryDelaysMs: [],
    sleep: async () => {},
  });

  return { session, calls, user };
}

test("successful logout calls the existing logout once and redirects to /login", async () => {
  const events = [];
  const redirects = [];
  const errors = [];
  let logoutCalls = 0;

  const controller = createLogoutController({
    logout: async () => {
      logoutCalls += 1;
      events.push("logout");
    },
    onStart: () => {
      events.push("start");
    },
    onSuccess: () => {
      redirects.push("/login");
      events.push("redirect");
    },
    onError: (message) => {
      errors.push(message);
    },
    onSettled: () => {
      events.push("settled");
    },
  });

  const result = await controller.logout();

  assert.equal(result, true);
  assert.equal(logoutCalls, 1);
  assert.deepEqual(redirects, ["/login"]);
  assert.deepEqual(errors, []);
  assert.deepEqual(events, ["start", "logout", "redirect", "settled"]);
  assert.equal(controller.isLoggingOut(), false);
});

test("duplicate logout clicks while a logout is in progress share one request", async () => {
  const gate = deferred();
  let logoutCalls = 0;
  let startCalls = 0;
  let successCalls = 0;
  const errors = [];

  const controller = createLogoutController({
    logout: () => {
      logoutCalls += 1;
      return gate.promise;
    },
    onStart: () => {
      startCalls += 1;
    },
    onSuccess: () => {
      successCalls += 1;
    },
    onError: (message) => {
      errors.push(message);
    },
  });

  const first = controller.logout();
  const second = controller.logout();

  assert.equal(second, first, "the in-flight logout promise should be reused");
  assert.equal(startCalls, 1);
  assert.equal(controller.isLoggingOut(), true);

  await Promise.resolve();
  assert.equal(logoutCalls, 1);

  gate.resolve();
  const [firstResult, secondResult] = await Promise.all([first, second]);

  assert.equal(firstResult, true);
  assert.equal(secondResult, true);
  assert.equal(logoutCalls, 1);
  assert.equal(startCalls, 1);
  assert.equal(successCalls, 1);
  assert.deepEqual(errors, []);
  assert.equal(controller.isLoggingOut(), false);
});

test("failed logout displays an error, preserves the authenticated session, and does not redirect", async () => {
  const logoutError = new ApiRequestError("Request failed with status 503.", 503);
  const { session, calls, user } = createSession({
    logout: () => {
      throw logoutError;
    },
  });

  await session.restoreSession();
  assert.equal(session.getSnapshot().status, "authenticated");

  const redirects = [];
  const errors = [];
  const controller = createLogoutController({
    logout: session.logout,
    onSuccess: () => {
      redirects.push("/login");
    },
    onError: (message) => {
      errors.push(message);
    },
  });

  const result = await controller.logout();

  assert.equal(result, false);
  assert.equal(calls.logout, 1);
  assert.deepEqual(redirects, [], "a failed logout must not redirect to /login");
  assert.equal(errors.length, 1);
  assert.match(errors[0], /still signed in/i);
  assert.match(errors[0], /try again/i);

  const snapshot = session.getSnapshot();
  assert.equal(snapshot.status, "authenticated");
  assert.equal(snapshot.user, user);
  assert.equal(snapshot.sessionError, null);
  assert.equal(controller.isLoggingOut(), false);
});

test("successful logout through the session controller clears state before redirecting", async () => {
  const { session, calls, user } = createSession();
  await session.restoreSession();

  const redirects = [];
  const errors = [];
  let statusAtRedirect = null;

  const controller = createLogoutController({
    logout: session.logout,
    onSuccess: () => {
      statusAtRedirect = session.getSnapshot().status;
      redirects.push("/login");
    },
    onError: (message) => {
      errors.push(message);
    },
  });

  const result = await controller.logout();

  assert.equal(result, true);
  assert.equal(calls.logout, 1);
  assert.deepEqual(redirects, ["/login"]);
  assert.deepEqual(errors, []);
  assert.equal(statusAtRedirect, "unauthenticated");

  const snapshot = session.getSnapshot();
  assert.equal(snapshot.status, "unauthenticated");
  assert.equal(snapshot.user, null);
  assert.notEqual(user, null);
});

test("logout error messages are meaningful while keeping the session", () => {
  const network = getLogoutErrorMessage(
    new ApiRequestError("Cannot reach GreenBasket.", 0)
  );
  assert.match(network, /still signed in/i);
  assert.match(network, /try again/i);

  const server = getLogoutErrorMessage(
    new ApiRequestError("Request failed with status 503.", 503)
  );
  assert.match(server, /still signed in/i);
  assert.match(server, /try again/i);

  const generic = getLogoutErrorMessage(new Error("unexpected"));
  assert.match(generic, /still signed in/i);
  assert.match(generic, /try again/i);
});
