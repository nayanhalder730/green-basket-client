import { StoreManagerOrderDetailExperience } from "@/components/store-manager/StoreManagerOrderDetailExperience";

export default async function StoreManagerOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <StoreManagerOrderDetailExperience orderId={id} />;
}
