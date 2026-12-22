import { AdminStoreFormExperience } from "@/components/admin/AdminStoreFormExperience";

export default async function AdminEditStorePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminStoreFormExperience mode="edit" storeId={id} />;
}
