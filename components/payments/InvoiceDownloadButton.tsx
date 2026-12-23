"use client";

import { useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { orderApi } from "@/lib/api";
import { downloadInvoicePdf } from "@/lib/invoice";

export function InvoiceDownloadButton({ orderId }: { orderId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const invoice = await orderApi.getMyInvoice(orderId);
      downloadInvoicePdf(invoice.blob, invoice.filename);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Invoice download failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <div>
    <Button type="button" onClick={() => void download()} disabled={busy} className="gap-2">
      {busy ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Download aria-hidden="true" className="size-4" />}
      {busy ? "Downloading invoice…" : "Download invoice"}
    </Button>
    {error ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
  </div>;
}
