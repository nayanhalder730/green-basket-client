import { LoaderCircle, ShoppingBasket } from "lucide-react";

export default function ApplicationLoading() {
  return (
    <main
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="flex min-h-dvh items-center justify-center bg-[#f5f3eb] px-5 text-[#213b2b]"
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-[#244b36] text-white">
          <ShoppingBasket className="size-6" aria-hidden="true" />
        </span>
        <p className="font-serif text-2xl">GreenBasket</p>
        <LoaderCircle
          className="size-5 motion-safe:animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
        <p className="text-sm text-[#68766a]">Loading your market…</p>
      </div>
    </main>
  );
}
