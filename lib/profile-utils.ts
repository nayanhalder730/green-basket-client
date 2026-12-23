import type { PublicUser, UpdateProfilePayload } from "./auth-types";

export interface ProfileFormValues {
  name: string;
  avatarUrl: string;
  phone: string;
}

export type ProfileFieldErrors = Partial<Record<keyof ProfileFormValues, string>>;

const PHONE_PATTERN = /^\+?[0-9][0-9\s\-()]{6,19}$/;

export function getProfileFormValues(user: PublicUser): ProfileFormValues {
  return {
    name: user.name,
    avatarUrl: user.avatarUrl ?? "",
    phone: user.phone ?? "",
  };
}

export function validateProfileForm(values: ProfileFormValues): ProfileFieldErrors {
  const errors: ProfileFieldErrors = {};
  const name = values.name.trim();
  if (name.length < 2 || name.length > 80) {
    errors.name = "Name must be between 2 and 80 characters.";
  }

  const avatarUrl = values.avatarUrl.trim();
  if (avatarUrl) {
    try {
      const parsed = new URL(avatarUrl);
      if (
        !["http:", "https:"].includes(parsed.protocol) ||
        !parsed.hostname ||
        parsed.username ||
        parsed.password
      ) {
        errors.avatarUrl = "Enter a valid HTTP or HTTPS image URL.";
      }
    } catch {
      errors.avatarUrl = "Enter a valid HTTP or HTTPS image URL.";
    }
  }

  const phone = values.phone.trim();
  if (phone && (phone.length > 20 || !PHONE_PATTERN.test(phone))) {
    errors.phone = "Enter a valid phone number.";
  }
  return errors;
}

export function profilePayloadFromValues(
  values: ProfileFormValues
): UpdateProfilePayload {
  return {
    name: values.name.trim(),
    avatarUrl: values.avatarUrl.trim() || null,
    phone: values.phone.trim() || null,
  };
}
