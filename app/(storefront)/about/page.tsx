import type { Metadata } from "next";
import { AboutPageExperience } from "@/components/storefront/AboutPageExperience";

export const metadata: Metadata = {
  title: "About GreenBasket | Freshness, Quality & Care in Every Basket",
  description:
    "Discover GreenBasket's thoughtful grocery marketplace — our story, values, promise, and a simpler way to shop for everyday essentials.",
};

export default function AboutPage() {
  return <AboutPageExperience />;
}
