import type { Metadata } from "next";
import { Mail, MessageCircle } from "lucide-react";
import { ContactMessageForm } from "@/components/storefront/ContactMessageForm";

export const metadata: Metadata = {
  title: "Contact GreenBasket",
  description:
    "Contact information and message availability for the GreenBasket grocery marketplace.",
};

export default function ContactPage() {
  return (
    <div className="min-h-full bg-[#f5f3eb] text-[#213b2b]">
      <section className="border-b border-[#d8dfd3] bg-[#eeefe7]">
        <div className="mx-auto max-w-[1440px] px-5 py-14 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
          <p className="mb-4 text-[0.68rem] font-semibold tracking-[0.18em] text-[#718460] uppercase">
            We’re here to listen
          </p>
          <h1 className="max-w-3xl font-serif text-4xl leading-[1.04] tracking-[-0.045em] text-[#1b3c2a] sm:text-5xl lg:text-6xl">
            Contact GreenBasket
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-[#617064] sm:text-lg sm:leading-8">
            Have a question or feedback about the marketplace? We want to make
            it clear how you can reach us and what contact options are currently
            available.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1440px] gap-10 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16 lg:px-12">
        <div>
          <p className="mb-3 text-[0.66rem] font-semibold tracking-[0.18em] text-[#718460] uppercase">
            Contact information
          </p>
          <h2 className="font-serif text-3xl tracking-[-0.035em] text-[#1b3c2a]">
            We’ll share verified details here.
          </h2>
          <p className="mt-4 max-w-lg text-sm leading-7 text-[#617064]">
            GreenBasket does not currently have verified public email or phone
            contact details configured. Temporary placeholder details in the
            site configuration are not presented here as support channels.
          </p>
          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <div className="flex items-start gap-3 border border-[#d6ddd1] bg-[#eeefe7] p-4">
              <Mail aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-[#52714c]" />
              <div>
                <h3 className="text-sm font-semibold text-[#294331]">Email</h3>
                <p className="mt-1 text-sm text-[#748174]">No verified public address available</p>
              </div>
            </div>
            <div className="flex items-start gap-3 border border-[#d6ddd1] bg-[#eeefe7] p-4">
              <MessageCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-[#52714c]" />
              <div>
                <h3 className="text-sm font-semibold text-[#294331]">Phone</h3>
                <p className="mt-1 text-sm text-[#748174]">No verified public number available</p>
              </div>
            </div>
          </div>
        </div>

        <ContactMessageForm />
      </section>
    </div>
  );
}

