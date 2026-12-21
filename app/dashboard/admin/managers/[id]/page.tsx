import { AdminManagerDetailExperience } from "@/components/admin/AdminManagerDetailExperience";

export default async function AdminManagerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminManagerDetailExperience managerId={id} />;
}
