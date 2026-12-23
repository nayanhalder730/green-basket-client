"use client";

import { useState } from "react";
import { Sprout } from "lucide-react";

export function ProductImage({
  src,
  alt,
  className = "",
  priority = false,
  fit = "cover",
}: {
  src?: string | null;
  alt: string;
  className?: string;
  priority?: boolean;
  fit?: "cover" | "contain";
}) {
  let safeSrc: string | null = null;
  if (src) {
    try {
      const parsed = new URL(src, "https://greenbasket.invalid");
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        safeSrc = src;
      }
    } catch {
      safeSrc = null;
    }
  }
  const [failedImages, setFailedImages] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const imageUnavailable = !safeSrc || failedImages.has(safeSrc);

  return (
    <div
      className={`relative isolate overflow-hidden bg-[#e8e9df] ${className}`}
    >
      {imageUnavailable ? (
        <div
          role={alt ? "img" : undefined}
          aria-label={alt ? `${alt} — image unavailable` : undefined}
          aria-hidden={!alt}
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#e8e9df] text-[#61735e]"
        >
          <span className="flex size-14 items-center justify-center rounded-full border border-[#c9d2c3] bg-[#f4f2e9]">
            <Sprout aria-hidden="true" className="size-7" />
          </span>
          <span className="font-serif text-sm tracking-wide">GreenBasket</span>
        </div>
      ) : (
        // Catalog image hosts are not verified for next/image remote configuration.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={safeSrc ?? undefined}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          referrerPolicy="no-referrer"
          onError={() => {
            if (!safeSrc) return;
            setFailedImages((previous) => new Set(previous).add(safeSrc));
          }}
          className={`absolute inset-0 size-full ${fit === "contain" ? "object-contain" : "object-cover"} transition-transform duration-500 group-hover:scale-[1.035]`}
        />
      )}
    </div>
  );
}
