import { Suspense } from "react";
import {
  PaymentReturnLoading,
  PaymentReturnPage,
} from "@/components/payments/PaymentReturnPage";

export default function PaymentCancelPage() {
  return (
    <Suspense fallback={<PaymentReturnLoading />}>
      <PaymentReturnPage kind="cancel" />
    </Suspense>
  );
}
