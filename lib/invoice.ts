export function downloadInvoicePdf(blob: Blob, filename: string): void {
  const safeFilename = /^GreenBasket-Invoice-[A-Za-z0-9_-]+\.pdf$/.test(filename)
    ? filename
    : "GreenBasket-Invoice.pdf";
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = safeFilename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
