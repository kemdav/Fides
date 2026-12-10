"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type LegalTocProps = {
  sections: readonly { id: string; heading: string }[];
};

/** table of contents that highlights the section currently in view */
export function LegalToc({ sections }: LegalTocProps) {
  const [active, setActive] = useState(sections[0]?.id ?? "");

  useEffect(() => {
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        const current = sections.find((section) => visible.has(section.id));
        if (current) setActive(current.id);
      },
      { rootMargin: "-112px 0px -60% 0px" }
    );
    for (const section of sections) {
      const el = document.getElementById(section.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [sections]);

  return (
    <nav aria-label="On this page">
      <p className="text-sm font-semibold uppercase text-burnt">On this page</p>
      <ul className="mt-3 flex flex-col border-l border-hairline text-sm">
        {sections.map((section) => {
          const current = section.id === active;
          return (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                aria-current={current ? "location" : undefined}
                onClick={() => setActive(section.id)}
                className={cn(
                  "-ml-px block border-l-2 py-1.5 pl-4 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus motion-reduce:transition-none",
                  current ? "border-burnt font-semibold text-burnt" : "border-transparent text-muted hover:text-ink"
                )}
              >
                {section.heading}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
