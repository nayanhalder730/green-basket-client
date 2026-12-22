import type {
  AdminManager,
  AdminStore,
  AdminStoreManagerSummary,
  AdminStoreProfilePayload,
  CreateAdminStorePayload,
} from "@/lib/admin-types";

export const ADMIN_STORE_PAGE_SIZE = 10;

export interface AdminStoreFormValues {
  name: string;
  slug: string;
  description: string;
  address: string;
  phone: string;
  email: string;
  logo: string;
  banner: string;
  managerId: string;
}

export type AdminStoreFormErrors = Partial<
  Record<keyof AdminStoreFormValues, string>
>;

export function isValidAdminStoreId(value: string): boolean {
  return /^[0-9a-fA-F]{24}$/.test(value);
}

export function filterEligibleStoreManagers(
  managers: readonly AdminManager[]
): AdminManager[] {
  return managers.filter(
    (manager) => manager.isActive && manager.assignedStoreId === null
  );
}

export function requiresStoreManagerReplacement(
  manager: AdminStoreManagerSummary | null
): boolean {
  return !manager?.isActive;
}

export function getAdminStoreFormValues(
  store?: AdminStore
): AdminStoreFormValues {
  return {
    name: store?.name ?? "",
    slug: store?.slug ?? "",
    description: store?.description ?? "",
    address: store?.address ?? "",
    phone: store?.phone ?? "",
    email: store?.email ?? "",
    logo: store?.logo ?? "",
    banner: store?.banner ?? "",
    managerId: "",
  };
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function validateAdminStoreForm(
  values: AdminStoreFormValues,
  { requireManager = false }: { requireManager?: boolean } = {}
): {
  errors: AdminStoreFormErrors;
  payload?: AdminStoreProfilePayload & { managerId?: string };
} {
  const errors: AdminStoreFormErrors = {};
  const name = values.name.trim();
  const slug = values.slug.trim().toLowerCase();
  const description = values.description.trim();
  const address = values.address.trim();
  const phone = values.phone.trim();
  const email = values.email.trim().toLowerCase();
  const logo = values.logo.trim();
  const banner = values.banner.trim();
  const managerId = values.managerId.trim();

  if (name.length < 2 || name.length > 100) {
    errors.name = "Store name must be between 2 and 100 characters.";
  }
  if (
    slug &&
    (slug.length > 120 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
  ) {
    errors.slug =
      "Use lowercase letters, numbers, and single hyphens for the slug.";
  }
  if (description.length < 10 || description.length > 2000) {
    errors.description =
      "Description must be between 10 and 2000 characters.";
  }
  if (address.length < 5 || address.length > 300) {
    errors.address = "Address must be between 5 and 300 characters.";
  }
  if (!/^\+?[0-9][0-9\s\-()]{6,19}$/.test(phone)) {
    errors.phone = "Enter a valid store phone number.";
  }
  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    errors.email = "Enter a valid store email address.";
  }
  if (logo && !isHttpUrl(logo)) {
    errors.logo = "Logo URL must begin with http:// or https://.";
  }
  if (banner && !isHttpUrl(banner)) {
    errors.banner = "Banner URL must begin with http:// or https://.";
  }
  if (requireManager && !isValidAdminStoreId(managerId)) {
    errors.managerId = "Choose an active, unassigned Store Manager.";
  } else if (managerId && !isValidAdminStoreId(managerId)) {
    errors.managerId = "Choose a valid Store Manager.";
  }

  if (Object.keys(errors).length > 0) return { errors };

  const payload: AdminStoreProfilePayload & { managerId?: string } = {
    name,
    description,
    address,
    phone,
    email,
    logo: logo || null,
    banner: banner || null,
    ...(slug ? { slug } : {}),
    ...(managerId ? { managerId } : {}),
  };

  return { errors, payload };
}

export function toCreateAdminStorePayload(
  payload: AdminStoreProfilePayload & { managerId?: string },
  managerId: string
): CreateAdminStorePayload {
  return {
    name: payload.name,
    ...(payload.slug ? { slug: payload.slug } : {}),
    description: payload.description,
    logo: payload.logo ?? null,
    banner: payload.banner ?? null,
    address: payload.address,
    phone: payload.phone,
    email: payload.email,
    managerId,
  };
}
