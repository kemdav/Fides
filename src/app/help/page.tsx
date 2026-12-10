import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";
import { buttonClasses } from "@/components/ui/button";
import { baseUrl } from "@/lib/landing-seo";
import { helpSections } from "@/lib/legal/help";

const description = "Answers to common questions about booking, accounts, plans and privacy on Fides.";

export const metadata: Metadata = {
  title: "Help & FAQ",
  description,
  alternates: { canonical: "/help" },
};

const faqJsonLd = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  url: `${baseUrl}/help`,
  mainEntity: helpSections.flatMap((section) =>
    (section.faqs ?? []).map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    }))
  ),
}).replace(/</g, "\\u003c");

export default function HelpPage() {
  return (
    <LegalPage
      eyebrow="Help & support"
      title="How can we help?"
      intro="Find quick answers below. If you cannot find what you need, send us a message and the Fides team will reply by email."
      sections={helpSections}
    >
      <div className="mt-12 flex max-w-[680px] flex-col items-start gap-4 rounded-lg border border-hairline bg-white p-6">
        <h2 className="font-display text-2xl text-ink">Still need help?</h2>
        <p className="text-base/7 text-muted">Tell us what you are trying to do and we will point you in the right direction.</p>
        <Link href="/contact" className={buttonClasses({ variant: "solid", size: "md" })}>
          Contact us
        </Link>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqJsonLd }} />
    </LegalPage>
  );
}
