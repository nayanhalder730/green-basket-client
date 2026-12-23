"use client";

import { useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import Image from "next/image";
import { Camera, Check, CircleAlert, PencilLine, RefreshCw, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiRequestError, authApi } from "@/lib/api";
import {
  getProfileFormValues,
  profilePayloadFromValues,
  validateProfileForm,
  type ProfileFieldErrors,
  type ProfileFormValues,
} from "@/lib/profile-utils";

export function ProfileFormExperience({
  accountType,
}: {
  accountType: "Customer" | "Store Manager" | "Admin";
}) {
  const { user } = useAuth();
  if (accountType === "Customer") return <CustomerProfilePanel key={user?.id ?? "loading"} />;
  return <SharedProfileForm accountType={accountType} />;
}

function SharedProfileForm({ accountType }: { accountType: "Store Manager" | "Admin" }) {
  const { user, restoreSession } = useAuth();
  const initialValues = useMemo(
    () => (user ? getProfileFormValues(user) : null),
    [user]
  );
  const [values, setValues] = useState<ProfileFormValues | null>(initialValues);
  const [savedValues, setSavedValues] = useState<ProfileFormValues | null>(initialValues);
  const [errors, setErrors] = useState<ProfileFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const submitLock = useRef(false);

  if (!user || !values || !savedValues) {
    return (
      <main className="flex-1 bg-[#f6f5ee] px-5 py-12 text-[#293c2e] sm:px-8">
        <p role="status" aria-live="polite" className="mx-auto max-w-3xl text-sm text-[#68766a]">
          Loading your profile…
        </p>
      </main>
    );
  }

  const hasChanges =
    values.name !== savedValues.name ||
    values.avatarUrl !== savedValues.avatarUrl ||
    values.phone !== savedValues.phone;

  function updateField(field: keyof ProfileFormValues, value: string) {
    setValues((current) => (current ? { ...current, [field]: value } : current));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError(null);
  }

  function cancelChanges() {
    if (isSaving) return;
    setValues(savedValues);
    setErrors({});
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current || isSaving || !values) return;
    const submittedValues = values;

    const nextErrors = validateProfileForm(submittedValues);
    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) {
      toast.error("Review the highlighted profile fields.");
      return;
    }

    submitLock.current = true;
    setIsSaving(true);
    try {
      const response = await authApi.updateProfile(
        profilePayloadFromValues(submittedValues)
      );
      const updatedValues = getProfileFormValues(response.user);
      setValues(updatedValues);
      setSavedValues(updatedValues);
      setErrors({});
      toast.success("Profile updated successfully.");
      // Refresh shared dashboard chrome from the same authenticated session.
      void restoreSession();
    } catch (error) {
      const message =
        error instanceof ApiRequestError
          ? error.message
          : "Your profile could not be saved. Please try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      submitLock.current = false;
      setIsSaving(false);
    }
  }

  return (
    <main className="min-h-full flex-1 bg-[#f6f5ee] text-[#293c2e]">
      <div className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8 sm:py-11">
        <header className="mb-8 border-b border-[#dfe3d7] pb-6">
          <p className="text-[0.68rem] font-semibold tracking-[0.2em] text-[#71806e] uppercase">
            {accountType} account
          </p>
          <h1 className="mt-2 font-serif text-3xl tracking-[-0.03em] text-[#263e30] sm:text-4xl">
            Personal profile
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#68766a]">
            Keep your contact details up to date. Your email address is read-only.
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          noValidate
          aria-busy={isSaving}
          className="space-y-6 border-y border-[#dfe3d7] bg-[#fbfaf5] px-5 py-6 sm:px-7 sm:py-8"
        >
          {formError ? (
            <div role="alert" className="border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-4 py-3 text-sm text-[#843e32]">
              {formError}
            </div>
          ) : null}

          <ProfileField id="profile-name" label="Full name" error={errors.name}>
            <Input
              id="profile-name"
              autoComplete="name"
              required
              maxLength={80}
              value={values.name}
              disabled={isSaving}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "profile-name-error" : undefined}
              onChange={(event) => updateField("name", event.target.value)}
            />
          </ProfileField>

          <ProfileField id="profile-email" label="Email address" hint="Email changes require a verified email-change flow, which is not currently available.">
            <Input id="profile-email" type="email" value={user.email} readOnly disabled />
          </ProfileField>

          <ProfileField id="profile-avatar-url" label="Profile photo URL" error={errors.avatarUrl} hint="Optional. Use an image URL beginning with http:// or https://.">
            <Input
              id="profile-avatar-url"
              type="url"
              inputMode="url"
              autoComplete="url"
              value={values.avatarUrl}
              disabled={isSaving}
              aria-invalid={Boolean(errors.avatarUrl)}
              aria-describedby={errors.avatarUrl ? "profile-avatar-url-error" : undefined}
              onChange={(event) => updateField("avatarUrl", event.target.value)}
            />
          </ProfileField>

          <ProfileField id="profile-phone" label="Phone number" error={errors.phone} hint="Optional. Include the country code when available.">
            <Input
              id="profile-phone"
              type="tel"
              autoComplete="tel"
              maxLength={20}
              value={values.phone}
              disabled={isSaving}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? "profile-phone-error" : undefined}
              onChange={(event) => updateField("phone", event.target.value)}
            />
          </ProfileField>

          <div className="flex flex-wrap justify-end gap-3 border-t border-[#e5e5da] pt-5">
            <Button type="button" variant="outline" disabled={isSaving || !hasChanges} onClick={cancelChanges}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving || !hasChanges} aria-busy={isSaving}>
              {isSaving ? "Saving profile…" : "Save profile"}
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
}

function CustomerProfilePanel() {
  const { user, status, sessionError, restoreSession } = useAuth();
  const currentValues = user ? getProfileFormValues(user) : null;
  const [values, setValues] = useState<ProfileFormValues | null>(currentValues);
  const [savedValues, setSavedValues] = useState<ProfileFormValues | null>(currentValues);
  const [errors, setErrors] = useState<ProfileFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const submitLock = useRef(false);

  if (status === "error") {
    return (
      <ProfileFrame>
        <section role="alert" className="border border-[#e6cfc7] bg-[#fffaf7] p-6 sm:p-8">
          <CircleAlert aria-hidden="true" className="size-6 text-[#a64d3d]" />
          <h2 className="mt-4 font-serif text-2xl text-[#263e30]">Your profile could not be loaded</h2>
          <p className="mt-2 text-sm leading-6 text-[#68766a]">{sessionError || "Check your connection and try again."}</p>
          <Button className="mt-5" type="button" variant="outline" onClick={() => void restoreSession()}>
            <RefreshCw aria-hidden="true" className="size-4" /> Try again
          </Button>
        </section>
      </ProfileFrame>
    );
  }

  if (status === "loading" || !user || !values || !savedValues) {
    return (
      <ProfileFrame>
        <div role="status" aria-live="polite" aria-label="Loading your profile" className="animate-pulse border-y border-[#dfe3d7] bg-[#fbfaf5] p-6 sm:p-9">
          <div className="flex items-center gap-5 border-b border-[#e5e5da] pb-7">
            <div className="size-20 rounded-full bg-[#e6e9df]" />
            <div className="space-y-3"><div className="h-5 w-40 bg-[#e6e9df]" /><div className="h-4 w-56 bg-[#eceee7]" /></div>
          </div>
          <div className="mt-7 grid gap-4 sm:grid-cols-2">{[0, 1, 2].map((item) => <div key={item} className="h-20 bg-[#f0f1eb]" />)}</div>
          <span className="sr-only">Loading your profile…</span>
        </div>
      </ProfileFrame>
    );
  }

  const hasChanges = values.name !== savedValues.name || values.avatarUrl !== savedValues.avatarUrl || values.phone !== savedValues.phone;
  const profileValues = values;
  function updateField(field: keyof ProfileFormValues, value: string) {
    setValues((current) => current ? { ...current, [field]: value } : current);
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError(null);
  }
  function cancelChanges() {
    if (isSaving) return;
    if (hasChanges && !window.confirm("Discard your unsaved profile changes?")) return;
    setValues(savedValues);
    setErrors({});
    setFormError(null);
    setIsEditing(false);
  }
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current || isSaving) return;
    const nextErrors = validateProfileForm(profileValues);
    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length) {
      toast.error("Review the highlighted profile fields.");
      return;
    }
    submitLock.current = true;
    setIsSaving(true);
    try {
      const response = await authApi.updateProfile(profilePayloadFromValues(profileValues));
      const updated = getProfileFormValues(response.user);
      setValues(updated);
      setSavedValues(updated);
      setIsEditing(false);
      setErrors({});
      toast.success("Profile updated successfully.");
      await restoreSession();
    } catch (error) {
      const message = error instanceof ApiRequestError ? error.message : "Your profile could not be saved. Please try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      submitLock.current = false;
      setIsSaving(false);
    }
  }

  const displayName = savedValues.name || "GreenBasket customer";
  return (
    <ProfileFrame>
      <section className="border-y border-[#dfe3d7] bg-[#fbfaf5]">
        <div className="flex flex-col gap-6 border-b border-[#e5e5da] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="flex min-w-0 items-center gap-5">
            <div className="relative flex size-[4.5rem] shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#d9dfd4] bg-[#edf1e8] text-[#315b42] sm:size-20">
              {savedValues.avatarUrl ? <Image src={savedValues.avatarUrl} alt={`${displayName}'s profile`} fill sizes="80px" unoptimized className="object-cover" /> : <UserRound aria-hidden="true" className="size-8" />}
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-serif text-2xl tracking-[-0.025em] text-[#263e30] sm:text-3xl">{displayName}</h2>
              <p className="mt-1 truncate text-sm text-[#68766a]">{user.email}</p>
              <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#315b42]"><Check aria-hidden="true" className="size-3.5" /> {user.isActive ? "Active customer account" : "Account inactive"}</span>
            </div>
          </div>
          {!isEditing && <Button type="button" variant="outline" onClick={() => setIsEditing(true)}><PencilLine aria-hidden="true" className="size-4" /> Edit profile</Button>}
        </div>

        {!isEditing ? (
          <div className="p-5 sm:p-8">
            <div className="mb-5 flex items-center justify-between gap-4">
              <div><p className="text-[0.66rem] font-semibold tracking-[0.18em] text-[#71806e] uppercase">Account details</p><h3 className="mt-1 font-serif text-xl text-[#263e30]">Your information</h3></div>
              <span className="text-xs text-[#788377]">Customer</span>
            </div>
            <dl className="grid gap-x-8 sm:grid-cols-2">
              <ProfileSummary label="Full name" value={savedValues.name} />
              <ProfileSummary label="Email address" value={user.email} />
              <ProfileSummary label="Phone number" value={savedValues.phone || "Not added"} />
              <ProfileSummary label="Profile photo" value={savedValues.avatarUrl ? "Photo added" : "Not added"} />
            </dl>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate aria-busy={isSaving} className="p-5 sm:p-8">
            <div className="mb-6"><p className="text-[0.66rem] font-semibold tracking-[0.18em] text-[#71806e] uppercase">Personal details</p><h3 className="mt-1 font-serif text-xl text-[#263e30]">Edit your profile</h3></div>
            {formError && <div role="alert" className="mb-5 border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-4 py-3 text-sm text-[#843e32]">{formError}</div>}
            <div className="grid gap-x-7 gap-y-5 sm:grid-cols-2">
              <ProfileField id="customer-profile-name" label="Full name" error={errors.name}><Input id="customer-profile-name" autoComplete="name" required maxLength={80} value={values.name} disabled={isSaving} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "customer-profile-name-error" : undefined} onChange={(event) => updateField("name", event.target.value)} /></ProfileField>
              <ProfileField id="customer-profile-email" label="Email address" hint="Email is managed through your verified sign-in method."><Input id="customer-profile-email" type="email" value={user.email} readOnly disabled /></ProfileField>
              <ProfileField id="customer-profile-phone" label="Phone number" error={errors.phone} hint="Optional. Include your country code when available."><Input id="customer-profile-phone" type="tel" autoComplete="tel" maxLength={20} value={values.phone} disabled={isSaving} aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "customer-profile-phone-error" : undefined} onChange={(event) => updateField("phone", event.target.value)} /></ProfileField>
              <ProfileField id="customer-profile-avatar" label="Profile photo URL" error={errors.avatarUrl} hint="Optional. Add an HTTP or HTTPS image address."><Input id="customer-profile-avatar" type="url" inputMode="url" value={values.avatarUrl} disabled={isSaving} aria-invalid={Boolean(errors.avatarUrl)} aria-describedby={errors.avatarUrl ? "customer-profile-avatar-error" : undefined} onChange={(event) => updateField("avatarUrl", event.target.value)} /></ProfileField>
            </div>
            <div className="mt-7 flex flex-wrap justify-end gap-3 border-t border-[#e5e5da] pt-5">
              <Button type="button" variant="outline" disabled={isSaving} onClick={cancelChanges}>Cancel</Button>
              <Button type="submit" disabled={isSaving || !hasChanges} aria-busy={isSaving}>{isSaving ? "Saving profile…" : "Save changes"}</Button>
            </div>
          </form>
        )}
      </section>
      <p className="mt-5 flex items-center gap-2 text-xs leading-5 text-[#788377]"><Camera aria-hidden="true" className="size-4 shrink-0" /> Your profile details are used to personalize your GreenBasket account.</p>
    </ProfileFrame>
  );
}

function ProfileFrame({ children }: { children: ReactNode }) {
  return <main className="min-h-full flex-1 bg-[#f6f5ee] text-[#293c2e]"><div className="mx-auto w-full max-w-4xl px-5 py-7 sm:px-8 sm:py-10"><header className="mb-7 border-b border-[#dfe3d7] pb-5"><p className="text-[0.68rem] font-semibold tracking-[0.2em] text-[#71806e] uppercase">Customer account</p><h1 className="mt-2 font-serif text-3xl tracking-[-0.03em] text-[#263e30] sm:text-4xl">Your profile</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#68766a]">Manage the personal details connected to your GreenBasket account.</p></header>{children}</div></main>;
}

function ProfileSummary({ label, value }: { label: string; value: string }) {
  return <div className="border-t border-[#e5e5da] py-4"><dt className="text-xs font-medium text-[#788377]">{label}</dt><dd className="mt-1 break-words text-sm font-medium text-[#354a3a]">{value}</dd></div>;
}

function ProfileField({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-start sm:gap-5">
      <Label htmlFor={id} className="pt-2 text-sm font-medium text-[#354a3a]">
        {label}
      </Label>
      <div className="min-w-0 space-y-1.5">
        {children}
        {hint ? <p className="text-xs leading-5 text-[#788377]">{hint}</p> : null}
        {error ? <p id={`${id}-error`} role="alert" className="text-xs text-[#a64d3d]">{error}</p> : null}
      </div>
    </div>
  );
}
