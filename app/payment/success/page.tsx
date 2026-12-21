import { Suspense } from "react";
import {
  PaymentReturnLoading,
  PaymentReturnPage,
} from "@/components/payments/PaymentReturnPage";

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<PaymentReturnLoading />}>
      <PaymentReturnPage kind="success" />
    </Suspense>
  );
}
