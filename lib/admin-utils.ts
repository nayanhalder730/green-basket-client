import type { CreateAdminManagerPayload } from "@/lib/admin-types";

export const ADMIN_MANAGER_PAGE_SIZE = 10;

export interface AdminManagerFormValues {
  name: string;
  email: string;
  password: string;
}

export type AdminManagerFormErrors = Partial<
  Record<keyof AdminManagerFormValues, string>
>;

export function validateAdminManagerForm(values: AdminManagerFormValues): {
  errors: AdminManagerFormErrors;
  payload?: CreateAdminManagerPayload;
} {
  const errors: AdminManagerFormErrors = {};
  const name = values.name.trim();
  const email = values.email.trim().toLowerCase();
  const password = values.password;

  if (name.length < 2 || name.length > 80) {
    errors.name = "Name must be between 2 and 80 characters.";
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (password.length < 6) {
    errors.password = "Password must be at least 6 characters.";
  } else if (!/[A-Z]/.test(password) || !/[a-z]/.test(password)) {
    errors.password =
      "Password must include at least one uppercase and one lowercase letter.";
  }

  if (Object.keys(errors).length > 0) {
    return { errors };
  }

  return {
    errors,
    payload: { name, email, password },
  };
}

export function isValidAdminManagerId(value: string): boolean {
  return /^[0-9a-fA-F]{24}$/.test(value);
}

export function formatAdminAuthProvider(value: string): string {
  if (value === "google") return "Google";
  if (value === "both") return "Local + Google";
  return "Password";
}

export function formatAdminDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}
