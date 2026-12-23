import { AdminStoreFormExperience } from "@/components/admin/AdminStoreFormExperience";

// The parent Admin RoleGuard omits protected children until the HTTP-only
// session and Admin role have been verified. Keep that authorization gate and
// allow this authenticated-only route to wait for the check before rendering.
export const instant = false;

export default function AdminNewStorePage() {
  return <AdminStoreFormExperience mode="create" />;
}
