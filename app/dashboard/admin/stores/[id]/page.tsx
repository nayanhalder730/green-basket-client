import { AdminStoreDetailExperience } from "@/components/admin/AdminStoreDetailExperience";

export default async function AdminStoreDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminStoreDetailExperience storeId={id} />;
}
