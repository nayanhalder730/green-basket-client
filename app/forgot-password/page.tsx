"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { Mail } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { useAuth } from "@/components/providers/AuthProvider";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiRequestError } from "@/lib/api";
import { authApi } from "@/lib/api";
import { validateEmail } from "@/lib/auth-validation";

interface ForgotPasswordErrors {
  email?: string;
}

export default function ForgotPasswordPage() {
  const { isSubmitting } = useAuth();

  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<ForgotPasswordErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isDisabled = isSubmitting || submitting;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const nextErrors: ForgotPasswordErrors = {};
    const emailError = validateEmail(email);
    if (emailError) nextErrors.email = emailError;
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      toast.error("Please check the highlighted field.");
      return;
    }

    if (submitting || isSubmitting) return;
    setSubmitting(true);

    try {
      await authApi.forgotPassword({ email: email.trim() });
      setSubmitted(true);
      toast.success(
        "If an account exists for this email, a password reset link has been sent."
      );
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

  function resetForm() {
    setEmail("");
    setErrors({});
    setFormError(null);
    setSubmitted(false);
    setSubmitting(false);
  }

  return (
    <AuthShell>
      <Card className="animate-in fade-in-0 slide-in-from-bottom-3 gap-0 duration-300">
        <CardHeader className="gap-3 pb-6">
          <Badge
            variant="secondary"
            className="w-fit bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
          >
            RESET YOUR PASSWORD
          </Badge>
          <CardTitle className="text-2xl">Forgot your password?</CardTitle>
          <CardDescription>
            Enter your email address and we will send you a secure link to
            choose a new password.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {submitted ? (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-col items-center gap-3 py-8 text-center"
            >
              <Mail className="size-8 text-emerald-600" aria-hidden="true" />
              <p className="text-sm text-muted-foreground">
                A password reset link has been sent to{" "}
                <span className="font-medium">{email}</span>, if an account
                exists for that address.
              </p>
              <p className="text-xs text-muted-foreground">
                Check your inbox (and spam folder) and open the link to set a
                new password. The link can be used once and expires shortly.
              </p>
              <Button
                type="button"
                size="lg"
                className="h-11 w-full bg-emerald-600 text-white hover:bg-emerald-700"
                onClick={resetForm}
              >
                Reset another password
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="grid gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="forgot-email">Email address</Label>
                <div className="relative">
                  <Mail
                    aria-hidden="true"
                    className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    id="forgot-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="h-11 pl-9"
                    disabled={isDisabled}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? "forgot-email-error" : undefined}
                  />
                </div>
                {errors.email ? (
                  <p id="forgot-email-error" role="alert" className="text-xs text-destructive">
                    {errors.email}
                  </p>
                ) : null}
              </div>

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
                  <>
                    Sending… <Mail className="size-4 animate-spin" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    Send reset link <Mail className="size-4 ml-1" aria-hidden="true" />
                  </>
                )}
              </Button>
            </form>
          )}
        </CardContent>

        <CardFooter className="justify-center pt-6 text-sm text-muted-foreground">
          Remember your password?{" "}
          <Link
            href="/login"
            className="ml-1 font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-300"
          >
            Sign in
          </Link>
        </CardFooter>
      </Card>
    </AuthShell>
  );
}
