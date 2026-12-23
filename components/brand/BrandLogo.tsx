import Image from "next/image";
import greenBasketLogo from "@/app/image/green-basket-logo.webp";

export function BrandLogo({
  size = 48,
  priority = false,
  className = "",
}: {
  size?: number;
  priority?: boolean;
  className?: string;
}) {
  return (
    <Image
      src={greenBasketLogo}
      alt="GreenBasket Logo"
      width={size}
      height={size}
      priority={priority}
      className={`block shrink-0 object-contain ${className}`}
    />
  );
}
