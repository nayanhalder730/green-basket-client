import { AdminOrderDetailExperience } from "@/components/admin/AdminOrderDetailExperience";

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminOrderDetailExperience orderId={id} />;
}
