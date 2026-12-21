import type { Metadata } from "next";
import { HomePageExperience } from "@/components/storefront/HomePageExperience";

export const metadata: Metadata = {
  title: "GreenBasket | The everyday grocery marketplace",
  description:
    "Browse grocery products, store details and current prices from GreenBasket stores.",
};

export default function HomePage() {
  return <HomePageExperience />;
}
