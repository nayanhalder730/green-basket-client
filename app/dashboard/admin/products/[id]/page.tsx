import { AdminProductDetailExperience } from "@/components/admin/AdminProductDetailExperience";

export default async function AdminProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminProductDetailExperience productId={id} />;
}
