import type { ReactNode } from "react";
import { Footer } from "@/components/landing/footer";
import { Icon } from "@/components/admin/icon";
import { Header } from "@/components/landing/header";
import { LegalToc } from "./legal-toc";
import type { LegalSection } from "@/lib/legal/types";

type LegalPageProps = {
  eyebrow: string;
  title: string;
  intro: string;
  updated?: string;
  sections: readonly LegalSection[];
  children?: ReactNode;
};

/** Shared shell for the public legal and help pages. */
export function LegalPage({ eyebrow, title, intro, updated, sections, children }: LegalPageProps) {
  return (
    <div className="bg-powder">
      <Header />
      <main className="px-4 py-12 sm:px-8 lg:px-[78px] lg:py-[72px]">
        <div className="mx-auto grid w-full max-w-[1100px] gap-10 lg:grid-cols-[240px_1fr] lg:gap-16">
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <LegalToc sections={sections} />
          </aside>

          <article className="min-w-0">
            <p className="text-sm font-semibold uppercase text-burnt">{eyebrow}</p>
            <h1 className="mt-2 font-display text-4xl leading-tight text-ink lg:text-[56px]">{title}</h1>
            {updated ? <p className="mt-3 text-sm text-muted">Last updated {updated}</p> : null}
            <p className="mt-6 max-w-[680px] text-lg text-muted">{intro}</p>

            <div className="mt-10 flex flex-col gap-10">
              {sections.map((section) => (
                <section key={section.id} id={section.id} className="scroll-mt-28">
                  <h2 className="font-display text-2xl text-ink">{section.heading}</h2>
                  {section.paragraphs?.map((paragraph) => (
                    <p key={paragraph} className="mt-3 max-w-[680px] text-base/7 text-muted">
                      {paragraph}
                    </p>
                  ))}
                  {section.faqs ? (
                    <div className="mt-4 flex max-w-[680px] flex-col gap-3">
                      {section.faqs.map((faq) => (
                        <details key={faq.question} className="group rounded-lg border border-hairline bg-white px-4 py-3">
                          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-sm text-base font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus [&::-webkit-details-marker]:hidden">
                            {faq.question}
                            <Icon name="chevron-down" className="size-5 shrink-0 text-muted transition-transform duration-300 group-open:rotate-180 motion-reduce:transition-none" />
                          </summary>
                          <p className="mt-3 text-base/7 text-muted">{faq.answer}</p>
                        </details>
                      ))}
                    </div>
                  ) : null}
                  {section.items ? (
                    <ul className="mt-3 flex max-w-[680px] list-disc flex-col gap-2 pl-5 text-base/7 text-muted marker:text-burnt">
                      {section.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              ))}
            </div>
            {children}
          </article>
        </div>
      </main>
      <Footer />
    </div>
  );
}
