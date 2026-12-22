import { AdminProductFormExperience } from "@/components/admin/AdminProductFormExperience";

export default async function AdminEditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminProductFormExperience mode="edit" productId={id} />;
}
