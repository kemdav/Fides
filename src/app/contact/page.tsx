import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Icon, type IconName } from "@/components/admin/icon";
import { landingLinks } from "@/components/landing/links";
import { legalEntity } from "@/lib/legal/entity";
import { Footer } from "@/components/landing/footer";
import { Header } from "@/components/landing/header";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Questions about Fides, pricing or getting started? Send us a message and we will get back to you.",
  alternates: { canonical: "/contact" },
};

const details: readonly { icon: IconName; title: string; text: string }[] = [
  { icon: "clock", title: "We reply by email", text: "Every message is read by the Fides team." },
  { icon: "letter", title: "Prefer email?", text: legalEntity.privacyEmail },
  { icon: "buildings", title: "Based in Cebu", text: legalEntity.address },
];

export default function ContactPage() {
  return (
    <div className="bg-powder">
      <Header />
      <main className="px-4 py-12 sm:px-8 lg:px-[78px] lg:py-[72px]">
        <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-10">
          <div className="mx-auto flex max-w-[640px] flex-col items-center gap-4 text-center">
            <p className="text-sm font-semibold uppercase text-burnt">Contact us</p>
            <h1 className="font-display text-4xl leading-tight text-ink lg:text-[56px]">
              Let&apos;s talk about <span className="text-burnt">your business</span>
            </h1>
            <p className="text-lg text-muted">
              Questions about plans, setup or booking your first demo? Send us a message and the Fides team will reply by email.
            </p>
          </div>

          <div className="grid overflow-hidden rounded-3xl border border-hairline bg-white shadow-card lg:grid-cols-[2fr_3fr]">
            <aside className="relative flex min-w-0 flex-col gap-6 overflow-hidden bg-sky/30 p-6 sm:p-10">
              <div aria-hidden className="pointer-events-none absolute -right-12 -top-12 size-44 rounded-full bg-sky/50" />
              <ul className="relative flex flex-col gap-5">
                {details.map((item) => (
                  <li key={item.title} className="flex items-center gap-4">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-burnt text-2xl text-white">
                      <Icon name={item.icon} />
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{item.title}</p>
                      <p className="break-words text-sm text-muted">{item.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="relative text-sm text-muted">
                Looking for a quick answer?{" "}
                <Link href={landingLinks.help} className="font-semibold text-burnt underline-offset-4 hover:underline">
                  Visit the Help &amp; FAQ
                </Link>
              </p>
              <div className="relative mt-auto flex items-end gap-3 pt-4">
                <Image src="/images/landing/fox-hero.svg" alt="" width={128} height={131} className="float-slow h-auto w-24 shrink-0 sm:w-28" />
                <p className="mb-4 rounded-2xl rounded-bl-sm bg-white px-4 py-3 text-sm font-semibold text-ink shadow-card">
                  Hi! Ask us anything about Fides.
                </p>
              </div>
            </aside>
            <ContactForm />
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
