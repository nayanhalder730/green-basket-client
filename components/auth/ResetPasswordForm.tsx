"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Lock, Mail } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Link from "next/link";
import { ApiRequestError } from "@/lib/api";
import { authApi } from "@/lib/api";
import { useAuth } from "@/components/providers/AuthProvider";
import { PasswordField } from "@/components/auth/PasswordField";
import { validateConfirmPassword, validatePassword } from "@/lib/auth-validation";

interface ResetPasswordErrors {
  password?: string;
  confirmPassword?: string;
}

export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isSubmitting } = useAuth();

  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<ResetPasswordErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isDisabled = isSubmitting || submitting;

  const missingToken =
    typeof token !== "string" || token.trim().length === 0;

  useEffect(() => {
    if (!missingToken) {
      // Token is read directly from the URL and never written to browser
      // storage. No effect is required beyond rendering the form.
    }
  }, [missingToken]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (missingToken) {
      setFormError("This reset link is missing a valid token. Please request a new one.");
      return;
    }

    const nextErrors: ResetPasswordErrors = {};
    const passwordError = validatePassword(password);
    if (passwordError) nextErrors.password = passwordError;
    const confirmError = validateConfirmPassword(password, confirmPassword);
    if (confirmError) nextErrors.confirmPassword = confirmError;
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      toast.error("Please check the highlighted fields.");
      return;
    }

    if (submitting || isSubmitting) return;
    setSubmitting(true);

    try {
      await authApi.resetPassword({
        token: token.trim(),
        password,
      });
      setSubmitted(true);
      toast.success("Your password has been updated. Please sign in again.");
      // Allow the success toast to render before navigating.
      setTimeout(() => {
        router.replace("/login");
      }, 1200);
    } catch (error) {
      setSubmitting(false);
      const message =
        error instanceof ApiRequestError
          ? error.status === 0
            ? "GreenBasket is unavailable right now. Please try again shortly."
            : error.message
          : "Something went wrong. Please try again.";
      setFormError(message);
      toast.error(message);
    }
  }

  function requestNewLink() {
    router.replace("/forgot-password");
  }

  return (
    <div className="flex min-h-dvh w-full flex-col bg-background">
      <Card className="animate-in fade-in-0 slide-in-from-bottom-3 gap-0 duration-300 mx-auto mt-10 mb-10 w-full max-w-md">
        <CardHeader className="gap-3 pb-6">
          <Badge
            variant="secondary"
            className="w-fit bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
          >
            CREATE A NEW PASSWORD
          </Badge>
          {missingToken ? (
            <>
              <CardTitle className="text-2xl">Invalid reset link</CardTitle>
              <CardDescription>
                This password reset link is missing a valid token. It may have
                expired or already been used.
              </CardDescription>
            </>
          ) : (
            <>
              <CardTitle className="text-2xl">Reset your password</CardTitle>
              <CardDescription>
                Choose a new password for your GreenBasket account. This link
                can be used once and expires shortly.
              </CardDescription>
            </>
          )}
        </CardHeader>

        <CardContent>
          {submitted ? (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-col items-center gap-3 py-8 text-center"
            >
              <Lock className="size-8 text-emerald-600" aria-hidden="true" />
              <p className="text-sm font-medium">
                Your password has been updated.
              </p>
              <p className="text-xs text-muted-foreground">
                You will be redirected to sign in with your new password.
              </p>
            </div>
          ) : missingToken ? (
            <div
              role="alert"
              className="flex flex-col items-center gap-3 py-8 text-center rounded-lg bg-destructive/5 border border-destructive/20 px-4 py-6"
            >
              <Mail className="size-6 text-destructive" aria-hidden="true" />
              <p className="text-sm text-muted-foreground">
                Please request a new password reset link.
              </p>
              <Button
                type="button"
                size="lg"
                className="h-11 w-full bg-emerald-600 text-white hover:bg-emerald-700"
                onClick={requestNewLink}
              >
                Request a new link
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="grid gap-4">
              <PasswordField
                id="reset-password"
                label="New password"
                value={password}
                onChange={setPassword}
                placeholder="At least 6 characters"
                autoComplete="new-password"
                error={errors.password}
                disabled={isDisabled}
              />

              <PasswordField
                id="confirm-reset-password"
                label="Confirm new password"
                value={confirmPassword}
                onChange={setConfirmPassword}
                placeholder="Repeat your password"
                autoComplete="new-password"
                error={errors.confirmPassword}
                disabled={isDisabled}
              />

              {formError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  <span>{formError}</span>
                </div>
              ) : null}

              <Button
                type="submit"
                size="lg"
                className="h-11 w-full bg-emerald-600 text-white hover:bg-emerald-700"
                disabled={isDisabled}
              >
                {isDisabled ? (
                  <span className="flex items-center gap-2">
                    Resetting… <Lock className="size-4 animate-spin" aria-hidden="true" />
                  </span>
                ) : (
                  <>
                    Set new password <Lock className="size-4 ml-1" aria-hidden="true" />
                  </>
                )}
              </Button>
            </form>
          )}
        </CardContent>

        <CardFooter className="justify-center pt-6 text-sm text-muted-foreground">
          {missingToken ? (
            <>
              Already have a password?{" "}
              <Link
                href="/login"
                className="ml-1 font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-300"
              >
                Sign in
              </Link>
            </>
          ) : (
            <>
              Remember your password?{" "}
              <Link
                href="/login"
                className="ml-1 font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-300"
              >
                Sign in
              </Link>
            </>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}

export function ResetPasswordFormLoading() {
  return (
    <div className="flex min-h-dvh w-full flex-col bg-background items-center justify-center py-20">
      <Card className="w-full max-w-md">
        <CardHeader className="gap-3 pb-6">
          <CardTitle className="text-2xl">Reset your password</CardTitle>
          <CardDescription>
            Please wait while we prepare your password reset form.
          </CardDescription>
        </CardHeader>
        <CardContent className="py-12 text-center">
          <p className="text-sm text-muted-foreground">Loading…</p>
        </CardContent>
      </Card>
    </div>
  );
}
