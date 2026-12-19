"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { ArrowRight, ImageIcon, Mail, Store, UserRound } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { PasswordField } from "@/components/auth/PasswordField";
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
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { ApiRequestError } from "@/lib/api";
import type { RegisterRole } from "@/lib/auth-types";
import {
  validateConfirmPassword,
  validateEmail,
  validateName,
  validateOptionalPhotoUrl,
  validatePassword,
} from "@/lib/auth-validation";

interface RegisterErrors {
  name?: string;
  email?: string;
  photoUrl?: string;
  password?: string;
  confirmPassword?: string;
}

export default function RegisterPage() {
  const router = useRouter();
  const { register, isSubmitting } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<RegisterRole>("customer");
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const nextErrors: RegisterErrors = {};
    const nameError = validateName(name);
    if (nameError) nextErrors.name = nameError;

    const emailError = validateEmail(email);
    if (emailError) nextErrors.email = emailError;

    const photoError = validateOptionalPhotoUrl(photoUrl);
    if (photoError) nextErrors.photoUrl = photoError;

    const passwordError = validatePassword(password);
    if (passwordError) nextErrors.password = passwordError;

    const confirmError = validateConfirmPassword(password, confirmPassword);
    if (confirmError) nextErrors.confirmPassword = confirmError;

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.error("Please check the highlighted fields.");
      return;
    }

    try {
      // The photo URL is a UI preference for now. The current register API
      // accepts only name, email, password and role, so we do not invent a field.
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
      });
      toast.success("Account created. Sign in to start shopping!");
      router.push("/login");
    } catch (error) {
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

  const roleOptions: {
    value: RegisterRole;
    title: string;
    description: string;
    icon: typeof UserRound;
  }[] = [
    {
      value: "customer",
      title: "Customer",
      description: "Shop groceries",
      icon: UserRound,
    },
    {
      value: "store_manager",
      title: "Store Manager",
      description: "Manage a store",
      icon: Store,
    },
  ];

  return (
    <AuthShell>
      <Card className="animate-in fade-in-0 slide-in-from-bottom-3 gap-0 duration-300">
        <CardHeader className="gap-3 pb-5">
          <Badge
            variant="secondary"
            className="w-fit bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
          >
            JOIN THE MARKET
          </Badge>
          <CardTitle className="text-2xl">Create your account</CardTitle>
          <CardDescription>
            A fresher way to shop from your neighbourhood stores.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="name">Full name</Label>
              <div className="relative">
                <UserRound
                  aria-hidden="true"
                  className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Your full name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="h-11 pl-9"
                  disabled={isSubmitting}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? "name-error" : undefined}
                />
              </div>
              {errors.name ? (
                <p id="name-error" role="alert" className="text-xs text-destructive">
                  {errors.name}
                </p>
              ) : null}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="register-email">Email address</Label>
              <div className="relative">
                <Mail
                  aria-hidden="true"
                  className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="register-email"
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
                  aria-describedby={errors.email ? "register-email-error" : undefined}
                />
              </div>
              {errors.email ? (
                <p
                  id="register-email-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {errors.email}
                </p>
              ) : null}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="photoUrl">
                Profile photo URL <span className="text-muted-foreground">(optional)</span>
              </Label>
              <div className="relative">
                <ImageIcon
                  aria-hidden="true"
                  className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="photoUrl"
                  name="photoUrl"
                  type="url"
                  inputMode="url"
                  placeholder="https://example.com/photo.jpg"
                  value={photoUrl}
                  onChange={(event) => setPhotoUrl(event.target.value)}
                  className="h-11 pl-9"
                  disabled={isSubmitting}
                  aria-invalid={Boolean(errors.photoUrl)}
                  aria-describedby={
                    errors.photoUrl ? "photoUrl-error" : "photoUrl-hint"
                  }
                />
              </div>
              {errors.photoUrl ? (
                <p id="photoUrl-error" role="alert" className="text-xs text-destructive">
                  {errors.photoUrl}
                </p>
              ) : (
                <p id="photoUrl-hint" className="text-xs text-muted-foreground">
                  Photo upload will be available in a future update.
                </p>
              )}
            </div>

            <fieldset disabled={isSubmitting}>
              <legend className="text-sm leading-none font-medium">I am joining as</legend>
              <div className="mt-2 grid grid-cols-2 gap-3">
                {roleOptions.map(({ value, title, description, icon: Icon }) => {
                  const selected = role === value;
                  return (
                    <label
                      key={value}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors",
                        selected
                          ? "border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600/30 dark:bg-emerald-500/10"
                          : "border-border hover:bg-muted/60"
                      )}
                    >
                      <input
                        type="radio"
                        name="role"
                        value={value}
                        checked={selected}
                        onChange={() => setRole(value)}
                        className="size-4 accent-emerald-600"
                      />
                      <Icon
                        className={cn(
                          "size-4 shrink-0",
                          selected ? "text-emerald-600" : "text-muted-foreground"
                        )}
                        aria-hidden="true"
                      />
                      <span className="grid gap-0.5">
                        <span className="text-sm font-medium">{title}</span>
                        <span className="text-xs text-muted-foreground">
                          {description}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <PasswordField
              id="register-password"
              label="Password"
              value={password}
              onChange={setPassword}
              placeholder="At least 6 characters"
              autoComplete="new-password"
              error={errors.password}
              disabled={isSubmitting}
            />

            <PasswordField
              id="confirm-password"
              label="Confirm password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              placeholder="Repeat your password"
              autoComplete="new-password"
              error={errors.confirmPassword}
              disabled={isSubmitting}
            />

            {formError ? (
              <div
                role="alert"
                className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {formError}
              </div>
            ) : null}

            <Button
              type="submit"
              size="lg"
              className="h-11 w-full bg-emerald-600 text-white hover:bg-emerald-700"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Creating account…" : "Create account"}
              {!isSubmitting ? (
                <ArrowRight className="size-4" aria-hidden="true" />
              ) : null}
            </Button>

            <p className="text-center text-xs text-muted-foreground">
              Admin accounts are never created through public registration.
            </p>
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
          Already have an account?{" "}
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
