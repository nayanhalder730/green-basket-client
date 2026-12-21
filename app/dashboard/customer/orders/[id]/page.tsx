import { CustomerOrderDetailExperience } from "@/components/customer/CustomerOrderDetailExperience";

export default async function CustomerOrderDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CustomerOrderDetailExperience orderId={id} />;
}
