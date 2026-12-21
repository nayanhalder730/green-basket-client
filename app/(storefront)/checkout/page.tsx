import { Suspense } from "react";
import { CheckoutPage } from "@/components/storefront/CheckoutExperience";

export default function CheckoutRoutePage() {
  return (
    <Suspense
      fallback={
        <section
          role="status"
          aria-live="polite"
          className="min-h-[65vh] px-4 py-20 text-center text-sm text-[#647267]"
        >
          Loading secure checkout…
        </section>
      }
    >
      <CheckoutPage />
    </Suspense>
  );
}
