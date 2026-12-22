import { Suspense } from "react";
import {
  ResetPasswordForm,
  ResetPasswordFormLoading,
} from "@/components/auth/ResetPasswordForm";

/**
 * Reset password page. The form is a client component because it reads the
 * `?token=` URL query parameter via `useSearchParams`. It is wrapped in
 * `<Suspense>` so Next.js can prerender the route while the token-dependent
 * content streams in at runtime.
 *
 * The reset token is read from the URL only and is never written to
 * localStorage or sessionStorage.
 */
export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<ResetPasswordFormLoading />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
