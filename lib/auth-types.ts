/**
 * Types that mirror the GreenBasket Express API.
 *
 * `PublicUser` matches `User.toPublicJSON()` in
 * green-basket-server/src/models/User.js exactly. Keeping this type in sync
 * prevents the frontend from expecting fields the backend never sends.
 */

export const USER_ROLES = {
  ADMIN: "admin",
  STORE_MANAGER: "store_manager",
  CUSTOMER: "customer",
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const AUTH_PROVIDERS = {
  LOCAL: "local",
  GOOGLE: "google",
  BOTH: "both",
} as const;

export type AuthProvider = (typeof AUTH_PROVIDERS)[keyof typeof AUTH_PROVIDERS];

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  authProvider: AuthProvider;
  avatarUrl: string | null;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
  assignedStoreId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** The API rejects attempts to register an admin, so only these two roles are allowed. */
export type RegisterRole = Extract<UserRole, "customer" | "store_manager">;

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role?: RegisterRole;
}

export interface LoginPayload {
  email: string;
  password: string;
}

/** Response `data` for /register, /login, /refresh and /me. */
export interface UserResponseData {
  user: PublicUser;
}
