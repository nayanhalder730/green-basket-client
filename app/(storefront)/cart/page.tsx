import { Suspense } from "react";
import { CartPageExperience } from "@/components/storefront/CartPageExperience";
import { CustomerRouteGuard } from "@/components/storefront/CustomerRouteGuard";

export default function CartPage() {
  return (
    <Suspense
      fallback={
        <section
          role="status"
          aria-live="polite"
          className="min-h-[65vh] px-4 py-20 text-center text-sm text-[#647267]"
        >
          Loading your basket…
        </section>
      }
    >
      <CustomerRouteGuard>
        <CartPageExperience />
      </CustomerRouteGuard>
    </Suspense>
  );
}
