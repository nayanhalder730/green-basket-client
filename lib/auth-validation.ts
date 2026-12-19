/**
 * Client-side validation that mirrors the Express backend rules.
 * This is for fast feedback only — the backend always re-validates input.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_PATTERN = /^https?:\/\/\S+$/i;

export function validateName(value: string): string | null {
  const name = value.trim();
  if (!name) return "Full name is required.";
  if (name.length < 2) return "Name must be at least 2 characters long.";
  if (name.length > 80) return "Name cannot exceed 80 characters.";
  return null;
}

export function validateEmail(value: string): string | null {
  const email = value.trim();
  if (!email) return "Email address is required.";
  if (!EMAIL_PATTERN.test(email)) return "Enter a valid email address.";
  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) return "Password is required.";
  if (value.length < 6) return "Password must be at least 6 characters long.";
  if (!/[A-Z]/.test(value)) return "Password must include an uppercase letter.";
  if (!/[a-z]/.test(value)) return "Password must include a lowercase letter.";
  return null;
}

export function validateConfirmPassword(
  password: string,
  confirmation: string
): string | null {
  if (!confirmation) return "Please confirm your password.";
  if (password !== confirmation) return "Passwords do not match.";
  return null;
}

export function validateOptionalPhotoUrl(value: string): string | null {
  const url = value.trim();
  if (!url) return null;
  if (!URL_PATTERN.test(url)) return "Enter a valid URL starting with http:// or https://";
  if (url.length > 500) return "Image URL is too long.";
  return null;
}
