import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  haveImageUrlsChanged,
  ImageUploadController,
  isImageUploadBlocked,
} from "../lib/image-upload-controller.ts";
import { uploadApi } from "../lib/api.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(path.join(root, file), "utf8");

function file(name) {
  return { name, type: "image/png", size: 100 };
}

function createHarness(initial = [], upload = async (image) => ({ url: `https://cdn.test/${image.name}` })) {
  const revoked = [];
  let previewId = 0;
  const controller = new ImageUploadController(
    initial,
    upload,
    (image) => `blob:${image.name}-${++previewId}`,
    (url) => revoked.push(url)
  );
  return { controller, revoked };
}

test("mount preserves existing image order, removes duplicate URLs, and exposes a stable snapshot", () => {
  const { controller } = createHarness([
    "https://cdn.test/first.png",
    "https://cdn.test/first.png",
    "https://cdn.test/second.png",
  ]);
  const firstSnapshot = controller.getSnapshot();
  assert.deepEqual(firstSnapshot.uploadedUrls, [
    "https://cdn.test/first.png",
    "https://cdn.test/second.png",
  ]);
  assert.equal(firstSnapshot, controller.getSnapshot());
  assert.deepEqual(firstSnapshot.status, {
    isUploading: false,
    hasIdle: false,
    hasErrors: false,
    hasSelected: false,
    hasQueued: false,
  });
  controller.dispose();
});

test("selected images queue and upload in order while preserving existing image URLs", async () => {
  const calls = [];
  const { controller } = createHarness(
    ["https://cdn.test/existing.png"],
    async (image) => {
      calls.push(image.name);
      return { url: `https://cdn.test/${image.name}` };
    }
  );
  controller.select(file("one.png"));
  controller.select(file("two.png"));
  assert.equal(controller.getSnapshot().status.hasSelected, true);
  assert.deepEqual(controller.getSnapshot().uploadedUrls, ["https://cdn.test/existing.png"]);

  controller.queueSelected();
  assert.equal(controller.getSnapshot().status.hasQueued, true);
  await controller.uploadQueued();

  assert.deepEqual(calls, ["one.png", "two.png"]);
  assert.deepEqual(controller.getSnapshot().uploadedUrls, [
    "https://cdn.test/existing.png",
    "https://cdn.test/one.png",
    "https://cdn.test/two.png",
  ]);
  assert.equal(controller.getSnapshot().status.hasIdle, false);
  controller.dispose();
});

test("uploading state is observable and concurrent upload requests do not duplicate a file", async () => {
  let finishUpload;
  let calls = 0;
  const { controller } = createHarness([], () => {
    calls += 1;
    return new Promise((resolve) => {
      finishUpload = resolve;
    });
  });
  controller.select(file("single.png"));
  controller.queueSelected();

  const firstUpload = controller.uploadQueued();
  assert.equal(controller.getSnapshot().status.isUploading, true);
  await controller.uploadQueued();
  assert.equal(calls, 1);
  finishUpload({ url: "https://cdn.test/single.png" });
  await firstUpload;
  assert.deepEqual(controller.getSnapshot().uploadedUrls, ["https://cdn.test/single.png"]);
  controller.dispose();
});

test("failed files remain retryable and retry starts immediately using the latest state", async () => {
  let calls = 0;
  const { controller } = createHarness([], async () => {
    calls += 1;
    if (calls === 1) throw new Error("Temporary upload failure.");
    return { url: "https://cdn.test/recovered.png" };
  });
  controller.select(file("retry.png"));
  const [image] = controller.getSnapshot().images;
  controller.queueSelected();
  await controller.uploadQueued();

  assert.equal(controller.getSnapshot().status.hasErrors, true);
  assert.equal(controller.getSnapshot().images[0].state, "failed");
  await controller.retry(image.id);

  assert.equal(calls, 2);
  assert.deepEqual(controller.getSnapshot().uploadedUrls, ["https://cdn.test/recovered.png"]);
  assert.equal(controller.getSnapshot().status.hasErrors, false);
  controller.dispose();
});

test("removing selected and uploaded images updates URLs and revokes local previews", async () => {
  const { controller, revoked } = createHarness();
  controller.select(file("remove.png"));
  const selected = controller.getSnapshot().images[0];
  controller.remove(selected.id);
  assert.deepEqual(revoked, [selected.preview]);

  controller.select(file("uploaded.png"));
  const uploaded = controller.getSnapshot().images[0];
  controller.queueSelected();
  await controller.uploadQueued();
  assert.deepEqual(controller.getSnapshot().uploadedUrls, ["https://cdn.test/uploaded.png"]);
  controller.remove(uploaded.id);
  assert.deepEqual(controller.getSnapshot().uploadedUrls, []);
  assert.deepEqual(revoked, [selected.preview, "blob:uploaded.png-2"]);
  controller.dispose();
});

test("duplicate successful URLs are not emitted and unmount ignores late upload completion", async () => {
  let finishUpload;
  const { controller, revoked } = createHarness(
    ["https://cdn.test/same.png"],
    () => new Promise((resolve) => { finishUpload = resolve; })
  );
  controller.select(file("same.png"));
  const selected = controller.getSnapshot().images[1];
  controller.queueSelected();
  const pending = controller.uploadQueued();
  controller.dispose();
  finishUpload({ url: "https://cdn.test/same.png" });
  await pending;

  assert.equal(controller.getSnapshot().images.length, 2);
  assert.deepEqual(revoked, [selected.preview]);
  assert.deepEqual(controller.getSnapshot().uploadedUrls, ["https://cdn.test/same.png"]);
});

test("URL change comparison prevents repeated parent updates for equal values", () => {
  assert.equal(haveImageUrlsChanged(["a", "b"], ["a", "b"]), false);
  assert.equal(haveImageUrlsChanged(["a"], ["a", "b"]), true);
  assert.equal(haveImageUrlsChanged(["a", "b"], ["b", "a"]), true);

  const component = read("components/ui/ImageUploader.tsx");
  assert.match(component, /useMemo|ImageUploadController/);
  assert.match(component, /useEffect\(\(\) => \{\s*const urls = snapshot\.uploadedUrls/);
  assert.match(component, /haveImageUrlsChanged\(lastEmittedUrls\.current, urls\)/);
  assert.doesNotMatch(component, /currentUploadedUrls/);
  assert.match(component, /mountedRef\.current\) return/);
});

test("submission gating blocks every incomplete state and allows uploaded or empty states", () => {
  assert.equal(isImageUploadBlocked({ isUploading: false, hasIdle: false, hasErrors: false }), false);
  assert.equal(isImageUploadBlocked({ isUploading: false, hasIdle: true, hasErrors: false }), true);
  assert.equal(isImageUploadBlocked({ isUploading: true, hasIdle: false, hasErrors: false }), true);
  assert.equal(isImageUploadBlocked({ isUploading: false, hasIdle: false, hasErrors: true }), true);
});

test("image upload sends multipart FormData with a browser-generated boundary", async () => {
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (input, init) => {
    request = new Request(input, init);
    return new Response(
      JSON.stringify({
        success: true,
        data: { url: "https://cdn.test/uploaded.png" },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  try {
    const result = await uploadApi.uploadImage(
      new File(["image bytes"], "uploaded.png", { type: "image/png" })
    );
    const contentType = request.headers.get("content-type");

    assert.match(contentType ?? "", /^multipart\/form-data;\s*boundary=/);
    assert.equal(request.credentials, "include");
    assert.equal(result.url, "https://cdn.test/uploaded.png");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("all product and store forms block submission while images are selected, queued, uploading, or failed", () => {
  const forms = [
    "components/admin/AdminProductFormExperience.tsx",
    "components/admin/AdminStoreFormExperience.tsx",
    "components/store-manager/ManagerProductForm.tsx",
    "components/store-manager/StoreManagerProfileExperience.tsx",
  ].map(read);

  assert.match(forms[0], /if \(uploadsPending\)/);
  assert.match(forms[1], /logoUploadPending \|\| bannerUploadPending/);
  assert.match(forms[1], /if \(uploadsPending\)/);
  assert.match(forms[2], /if \(uploadsPending\)/);
  assert.match(forms[3], /pendingImages\.logo \|\| pendingImages\.banner/);
  for (const form of forms) assert.match(form, /isImageUploadBlocked\(status\)/);
  assert.match(forms[2], /submitLock\.current/);
  assert.match(forms[3], /submitLock\.current/);
});
