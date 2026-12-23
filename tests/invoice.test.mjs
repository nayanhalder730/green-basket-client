import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { orderApi, ApiRequestError } from "../lib/api.ts";
import { downloadInvoicePdf } from "../lib/invoice.ts";

test("invoice API downloads an authenticated PDF Blob with the server filename", async () => {
  const originalFetch = globalThis.fetch;
  const pdf = new Blob(["%PDF-1.4\n%%EOF"], { type: "application/pdf" });
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url: String(url), options };
    return new Response(pdf, { headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="GreenBasket-Invoice-GB-20261223-A1B2C3D4.pdf"',
    } });
  };
  try {
    const result = await orderApi.getMyInvoice("order/123");
    assert.match(request.url, /\/api\/orders\/my\/order%2F123\/invoice$/);
    assert.equal(request.options.credentials, "include");
    assert.equal(request.options.headers.Accept, "application/pdf");
    assert.equal(result.blob.type, "application/pdf");
    assert.equal(await result.blob.text(), "%PDF-1.4\n%%EOF");
    assert.equal(result.filename, "GreenBasket-Invoice-GB-20261223-A1B2C3D4.pdf");
  } finally { globalThis.fetch = originalFetch; }
});

test("invoice API preserves authorization and server error messages", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ success: false, message: "An invoice is available after payment is confirmed." }), {
    status: 409, headers: { "Content-Type": "application/json" },
  });
  try {
    await assert.rejects(orderApi.getMyInvoice("order-id"), (error) =>
      error instanceof ApiRequestError && error.status === 409 && /payment is confirmed/.test(error.message));
  } finally { globalThis.fetch = originalFetch; }
});

test("invoice downloader uses a PDF Blob and safe filename", () => {
  const originalDocument = globalThis.document;
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  let clicked;
  let createdBlob;
  URL.createObjectURL = (blob) => { createdBlob = blob; return "blob:invoice"; };
  URL.revokeObjectURL = () => {};
  globalThis.document = {
    createElement: () => ({ click() { clicked = { href: this.href, download: this.download }; }, remove() {} }),
    body: { append() {} },
  };
  try {
    const blob = new Blob(["%PDF-1.4"], { type: "application/pdf" });
    downloadInvoicePdf(blob, "GreenBasket-Invoice-GB-123.pdf");
    assert.equal(createdBlob, blob);
    assert.deepEqual(clicked, { href: "blob:invoice", download: "GreenBasket-Invoice-GB-123.pdf" });
  } finally {
    globalThis.document = originalDocument;
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
  }
});

test("invoice download button provides pending and failure feedback", async () => {
  const source = await readFile(new URL("../components/payments/InvoiceDownloadButton.tsx", import.meta.url), "utf8");
  assert.match(source, /disabled=\{busy\}/);
  assert.match(source, /Downloading invoice/);
  assert.match(source, /role="alert"/);
});
