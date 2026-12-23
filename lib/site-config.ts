/** Temporary customer support destinations; replace with GreenBasket's final details. */
export const footerContact = {
  email: "support@greenbasket.com",
  whatsappDisplay: "+8801700000000",
  whatsappUrl: "https://wa.me/8801700000000",
} as const;

/** Official social destinations currently supplied for the storefront footer. */
export const footerSocialLinks = [
  { label: "YouTube", href: "https://youtube.com" },
  { label: "Facebook", href: "https://facebook.com" },
  { label: "Instagram", href: "https://instagram.com" },
] as const;

/** Keep this static for Next.js prerendering; update when the calendar year changes. */
export const footerCopyrightYear = 2026;
