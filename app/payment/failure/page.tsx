import { Suspense } from "react";
import {
  PaymentReturnLoading,
  PaymentReturnPage,
} from "@/components/payments/PaymentReturnPage";

export default function PaymentFailurePage() {
  return (
    <Suspense fallback={<PaymentReturnLoading message="Loading payment details…" />}>
      <PaymentReturnPage kind="failure" />
    </Suspense>
  );
}
