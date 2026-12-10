import Link from "next/link";
import { landingLinks } from "@/components/landing/links";
import { cn } from "@/lib/utils";

const links = [
  { label: "Terms", href: landingLinks.terms },
  { label: "Privacy", href: landingLinks.privacy },
  { label: "Help", href: landingLinks.help },
] as const;

type LegalLinksProps = {
  className?: string;
  linkClassName?: string;
};

/** Terms, Privacy and Help links reused by the footer and the auth screens. */
export function LegalLinks({ className, linkClassName }: LegalLinksProps) {
  return (
    <nav aria-label="Legal and support" className={cn("flex flex-wrap items-center gap-x-5 gap-y-2", className)}>
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className={cn(
            "rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
            linkClassName
          )}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
