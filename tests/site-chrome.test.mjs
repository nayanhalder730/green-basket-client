import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  footerContact,
  footerCopyrightYear,
  footerSocialLinks,
} from "../lib/site-config.ts";

const headerSource = await readFile(
  new URL("../components/storefront/StorefrontHeader.tsx", import.meta.url),
  "utf8"
);
const footerSource = await readFile(
  new URL("../components/storefront/StorefrontFooter.tsx", import.meta.url),
  "utf8"
);
const brandSource = await readFile(
  new URL("../components/brand/BrandLogo.tsx", import.meta.url),
  "utf8"
);

const brandPlacementFiles = [
  "../components/storefront/StorefrontHeader.tsx",
  "../components/storefront/StorefrontFooter.tsx",
  "../components/storefront/ProductImage.tsx",
  "../components/auth/AuthShell.tsx",
  "../components/auth/DashboardHeader.tsx",
  "../components/payments/PaymentReturnPage.tsx",
  "../app/error.tsx",
  "../app/not-found.tsx",
  "../app/loading.tsx",
];
const brandPlacementSources = await Promise.all(
  brandPlacementFiles.map((file) =>
    readFile(new URL(file, import.meta.url), "utf8")
  )
);

test("official WebP asset is readable and statically imported with stable dimensions", async () => {
  const logo = await readFile(
    new URL("../app/image/green-basket-logo.webp", import.meta.url)
  );
  assert.equal(logo.toString("ascii", 0, 4), "RIFF");
  assert.equal(logo.toString("ascii", 8, 12), "WEBP");
  assert.match(brandSource, /@\/app\/image\/green-basket-logo\.webp/);
  assert.match(brandSource, /alt="GreenBasket Logo"/);
  assert.match(brandSource, /width=\{size\}/);
  assert.match(brandSource, /height=\{size\}/);
  assert.match(brandSource, /object-contain/);
});

test("all shared GreenBasket logo placements use the same BrandLogo component", () => {
  assert.equal(brandPlacementSources.length, 9);
  for (const source of brandPlacementSources) {
    assert.match(source, /<BrandLogo\b/);
  }
});

test("footer support destinations are centralized and use the requested temporary values", () => {
  assert.equal(footerCopyrightYear, 2026);
  assert.equal(footerContact.email, "support@greenbasket.com");
  assert.equal(footerContact.whatsappDisplay, "+8801700000000");
  assert.equal(footerContact.whatsappUrl, "https://wa.me/8801700000000");
  assert.match(footerSource, /mailto:\$\{footerContact\.email\}/);
  assert.match(footerSource, /href=\{footerContact\.whatsappUrl\}/);
  assert.match(footerSource, /Temporary contact details/);
});

test("footer social links open the configured destinations safely with accessible names", () => {
  assert.deepEqual(footerSocialLinks, [
    { label: "YouTube", href: "https://youtube.com" },
    { label: "Facebook", href: "https://facebook.com" },
    { label: "Instagram", href: "https://instagram.com" },
  ]);
  assert.match(footerSource, /target="_blank"/);
  assert.match(footerSource, /rel="noreferrer"/);
  assert.match(footerSource, /aria-label=\{`GreenBasket on \$\{social\.label\}/);
});

test("storefront chrome keeps role-aware account destinations and the live cart count", () => {
  assert.match(headerSource, /useAuth\(\)/);
  assert.match(headerSource, /useCart\(\)/);
  assert.match(headerSource, /cart\?\.itemCount \?\? 0/);
  assert.match(headerSource, /getDashboardPath\(user\.role\)/);
  assert.match(headerSource, /aria-expanded=\{mobileOpen\}/);
  assert.match(headerSource, /onClick=\{\(\) => setMobileOpen\(false\)\}/);
  assert.match(headerSource, /<BrandLogo size=\{48\} priority \/>/);
});

