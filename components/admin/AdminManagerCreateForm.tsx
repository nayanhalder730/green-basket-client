"use client";

import { useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { AlertTriangle, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CreateAdminManagerPayload } from "@/lib/admin-types";
import {
  validateAdminManagerForm,
  type AdminManagerFormErrors,
  type AdminManagerFormValues,
} from "@/lib/admin-utils";

const INITIAL_VALUES: AdminManagerFormValues = {
  name: "",
  email: "",
  password: "",
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "The Store Manager account could not be created.";
}

export function AdminManagerCreateForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (payload: CreateAdminManagerPayload) => Promise<void>;
  onCancel: () => void;
}) {
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState<AdminManagerFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);

  function updateField(field: keyof AdminManagerFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setServerError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current) return;

    const validation = validateAdminManagerForm(values);
    setErrors(validation.errors);
    setServerError(null);
    if (!validation.payload) return;

    submitLock.current = true;
    setIsSubmitting(true);
    try {
      await onSubmit(validation.payload);
    } catch (error) {
      setServerError(getErrorMessage(error));
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="border-l-2 border-[#7d9278] bg-[#eef2e9] px-4 py-3 text-sm leading-5 text-[#456044]">
        New accounts are active immediately and begin without an assigned
        Store. Assign a Store through Store management when ready.
      </div>

      <Field id="manager-name" label="Full name" error={errors.name}>
        <Input
          id="manager-name"
          autoComplete="name"
          maxLength={80}
          required
          value={values.name}
          onChange={(event) => updateField("name", event.target.value)}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "manager-name-error" : undefined}
        />
      </Field>

      <Field id="manager-email" label="Email address" error={errors.email}>
        <Input
          id="manager-email"
          type="email"
          autoComplete="email"
          required
          value={values.email}
          onChange={(event) => updateField("email", event.target.value)}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "manager-email-error" : undefined}
        />
      </Field>

      <Field
        id="manager-password"
        label="Temporary password"
        error={errors.password}
        hint="At least 6 characters, with uppercase and lowercase letters."
      >
        <Input
          id="manager-password"
          type="password"
          autoComplete="new-password"
          minLength={6}
          required
          value={values.password}
          onChange={(event) => updateField("password", event.target.value)}
          aria-invalid={Boolean(errors.password)}
          aria-describedby={
            errors.password ? "manager-password-error" : undefined
          }
        />
      </Field>

      {serverError ? (
        <p
          role="alert"
          className="flex items-start gap-2 border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-3 py-3 text-sm text-[#843e32]"
        >
          <AlertTriangle
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0"
          />
          <span>{serverError}</span>
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-2 border-t border-[#e2e6dd] pt-4 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
          className="border-[#cbd4c8] bg-[#faf9f4] text-[#526657]"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting}
          className="gap-2 bg-[#244b36] text-white hover:bg-[#173c2a]"
        >
          {isSubmitting ? (
            <>
              <LoaderCircle
                aria-hidden="true"
                className="size-4 motion-safe:animate-spin motion-reduce:animate-none"
              />
              Creating account
            </>
          ) : (
            "Create Store Manager"
          )}
        </Button>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  const errorId = `${id}-error`;
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-[#344938]">
        {label}
      </Label>
      {children}
      {hint && !error ? (
        <p className="text-xs leading-5 text-[#788377]">{hint}</p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-xs text-[#98493d]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
