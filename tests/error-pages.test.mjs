import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { retryErrorBoundary } from "../lib/error-boundary-utils.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");

test("custom 404 explains the missing page and links home and to the shop", () => {
  const page = read("app/not-found.tsx");

  assert.match(page, /404 · PAGE NOT FOUND/);
  assert.match(page, /We couldn’t find the page you were looking for/);
  assert.match(page, /href="\/"[\s\S]*?Return home/);
  assert.match(page, /href="\/shop"[\s\S]*?Visit the shop/);
  assert.match(page, /aria-label="Page navigation"/);
});

test("unexpected error boundary retries through reset and offers safe home navigation", () => {
  let resetCount = 0;
  retryErrorBoundary(() => {
    resetCount += 1;
  });
  assert.equal(resetCount, 1);

  const page = read("app/error.tsx");
  assert.match(page, /^"use client";/);
  assert.match(page, /startTransition\(\(\) => retryErrorBoundary\(reset\)\)/);
  assert.match(page, /disabled=\{isRetrying\}/);
  assert.match(page, /href="\/"[\s\S]*?Return home/);
});

test("error boundary shows generic copy and does not render error details", () => {
  const page = read("app/error.tsx");
  assert.match(page, /Something went wrong\./);
  assert.match(page, /unexpected snag while opening this page/);
  assert.doesNotMatch(page, /error\.message|error\.stack|error\.digest/);
  assert.doesNotMatch(page, /console\.(log|error)/);
});

test("root layout and existing dashboard routes remain the application shell", () => {
  const rootLayout = read("app/layout.tsx");
  assert.match(rootLayout, /<AuthProvider>\{children\}<\/AuthProvider>/);
  assert.equal(read("app/dashboard/customer/layout.tsx").includes("CustomerDashboardNav"), true);
  assert.equal(read("app/dashboard/admin/layout.tsx").includes("AdminNavigation"), true);
});
