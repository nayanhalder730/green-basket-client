"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { ArrowRight, Mail, ShieldCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { PasswordField } from "@/components/auth/PasswordField";
import { AccessLoading } from "@/components/auth/RoleGuard";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ApiRequestError } from "@/lib/api";
import { validateEmail } from "@/lib/auth-validation";
import {
  resolveAuthenticatedLoginRedirect,
  resolvePostLoginDestination,
  sanitizeRedirectPath,
} from "@/lib/auth-roles";

interface LoginErrors {
  email?: string;
  password?: string;
}

export default function LoginPage() {
  const router = useRouter();
  const { login, isSubmitting, status, user } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [redirectTo, setRedirectTo] = useState<string | null>(null);
  const oauthNoticeHandled = useRef(false);
  const authenticatedRedirectHandled = useRef(false);
  const loginAttemptInFlight = useRef(false);

  // The backend redirects failed Google logins here with ?error=&message=.
  useEffect(() => {
    if (oauthNoticeHandled.current) return;
    oauthNoticeHandled.current = true;

    // Read the URL in an async continuation; this keeps state updates out of
    // the synchronous effect body and avoids a hydration mismatch.
    void Promise.resolve().then(() => {
      const params = new URLSearchParams(window.location.search);

      if (params.get("error")) {
        const backendMessage = params.get("message");
        const message =
          backendMessage && backendMessage.length <= 300
            ? backendMessage
            : "Google sign-in could not be completed. Please try again.";
        setFormError(message);
        toast.error(message);
      }

      const destination = sanitizeRedirectPath(params.get("next"));
      if (destination) setRedirectTo(destination);
    });
  }, []);

  // An already-authenticated visitor should not stay on the login form. A login
  // just submitted from this page redirects to its resolved destination below
  // instead, so we never overwrite a preserved intended destination here.
  useEffect(() => {
    if (loginAttemptInFlight.current) return;
    if (authenticatedRedirectHandled.current) return;

    const redirectPath = resolveAuthenticatedLoginRedirect(
      status === "authenticated" ? user : null
    );
    if (!redirectPath) return;

    authenticatedRedirectHandled.current = true;
    router.replace(redirectPath);
  }, [status, user, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const nextErrors: LoginErrors = {};
    const emailError = validateEmail(email);
    if (emailError) nextErrors.email = emailError;
    if (!password) nextErrors.password = "Password is required.";
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      toast.error("Please check the highlighted fields.");
      return;
    }

    try {
      loginAttemptInFlight.current = true;
      const user = await login({ email: email.trim(), password });
      const destination = resolvePostLoginDestination(user.role, redirectTo);
      const firstName = user.name.trim().split(" ")[0] || "there";
      toast.success(`Welcome back, ${firstName}!`);
      router.replace(destination);
    } catch (error) {
      loginAttemptInFlight.current = false;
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

  // While an authenticated session is being redirected to its dashboard, keep
  // the login form out of view so it cannot be submitted again.
  if (status === "authenticated" && user) {
    return <AccessLoading />;
  }

  return (
    <AuthShell>
      <Card className="animate-in fade-in-0 slide-in-from-bottom-3 gap-0 duration-300">
        <CardHeader className="gap-3 pb-6">
          <Badge
            variant="secondary"
            className="w-fit bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
          >
            WELCOME BACK
          </Badge>
          <CardTitle className="text-2xl">Sign in to GreenBasket</CardTitle>
          <CardDescription>
            Your basket, orders and favourite stores are waiting.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="email">Email address</Label>
              <div className="relative">
                <Mail
                  aria-hidden="true"
                  className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="h-11 pl-9"
                  disabled={isSubmitting}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "email-error" : undefined}
                />
              </div>
              {errors.email ? (
                <p id="email-error" role="alert" className="text-xs text-destructive">
                  {errors.email}
                </p>
              ) : null}
            </div>

            <PasswordField
              id="password"
              label="Password"
              value={password}
              onChange={setPassword}
              placeholder="Enter your password"
              autoComplete="current-password"
              error={errors.password}
              disabled={isSubmitting}
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(event) => setRememberMe(event.target.checked)}
                  className="size-4 accent-emerald-600"
                  disabled={isSubmitting}
                />
                Remember me
              </label>

              <Dialog>
                <DialogTrigger
                  render={
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      className="h-auto p-0 text-xs"
                    />
                  }
                >
                  Forgot password?
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Password reset</DialogTitle>
                    <DialogDescription>
                      Automated password reset is not available yet. If you
                      cannot sign in, please contact GreenBasket support or your
                      store manager and we will help you regain access securely.
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter showCloseButton />
                </DialogContent>
              </Dialog>
            </div>
            <p className="-mt-2 text-xs text-muted-foreground">
              “Remember me” is a display preference only. Your session is
              protected by HTTP-only cookies, never browser storage.
            </p>

            {formError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            ) : null}

            <Button
              type="submit"
              size="lg"
              className="h-11 w-full bg-emerald-600 text-white hover:bg-emerald-700"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Signing in…" : "Sign in"}
              {!isSubmitting ? (
                <ArrowRight className="size-4" aria-hidden="true" />
              ) : null}
            </Button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <Separator className="flex-1" />
            <span className="text-xs tracking-wide text-muted-foreground uppercase">
              or
            </span>
            <Separator className="flex-1" />
          </div>

          <GoogleButton />
        </CardContent>

        <CardFooter className="justify-center pt-6 text-sm text-muted-foreground">
          New to GreenBasket?{" "}
          <Link
            href="/register"
            className="ml-1 font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-300"
          >
            Create an account
          </Link>
        </CardFooter>
      </Card>
    </AuthShell>
  );
}
