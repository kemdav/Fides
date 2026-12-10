"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonClasses } from "@/components/ui";
import { cn } from "@/lib/utils";
import { MobileMenu } from "@/components/landing/mobile-menu";
import { TutorialReplayButton } from "@/features/tutorial";
import { BookingTourTrigger } from "@/features/tutorial/booking-tour";

export type StorefrontNav = { label: string; href: string };

export interface StorefrontHeaderProps {
  /** Tenant display name shown as the logo text. */
  businessName: string;
  logoUrl?: string | null;
  /** Navigation links rendered in the header. */
  navLinks: StorefrontNav[];
  /** Currently-active nav href (used for underline indicator). */
  activeHref?: string;
  contactHref?: string;
  homeHref?: string;
  bookHref?: string;
}

export function StorefrontHeader({
  businessName,
  logoUrl,
  navLinks,
  activeHref,
  contactHref = "#contact",
  homeHref = "#home",
  bookHref = "#book",
}: StorefrontHeaderProps) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const prevBody = document.body.style.overflow;
    const prevRoot = root.style.overflow;
    document.body.style.overflow = "hidden";
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const mq = window.matchMedia("(min-width: 1024px)");
    const onMq = () => mq.matches && setOpen(false);
    window.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    return () => {
      document.body.style.overflow = prevBody;
      root.style.overflow = prevRoot;
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
    };
  }, [open]);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 h-16 bg-powder transition-shadow duration-300 lg:h-[88px]",
        scrolled && "shadow-header"
      )}
    >
      <div className="relative mx-auto flex h-full max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:px-14">
        {/* Logo */}
        <Link
          href={homeHref}
          className="flex min-w-0 items-center gap-2 rounded-sm font-display text-2xl leading-[normal] text-burnt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus lg:max-w-1/4 lg:text-4xl"
        >
          {logoUrl ? (
            <Image src={logoUrl} alt={businessName} width={44} height={44} className="size-11 shrink-0 rounded object-contain" unoptimized />
          ) : (
            <span className="truncate">{businessName}</span>
          )}
        </Link>

        {/* Desktop nav */}
        <div className="hidden flex-1 items-center justify-end gap-3 lg:flex">
          <nav
            aria-label="Primary"
            className="mx-auto flex items-center gap-1"
          >
            {navLinks.map((link) => {
              const isActive = activeHref === link.href;
              return (
                <Link
                  key={link.label}
                  href={link.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative px-4 py-2 text-base/6 font-semibold transition-colors",
                    isActive
                      ? "text-burnt-dark"
                      : "text-muted hover:text-burnt-dark"
                  )}
                >
                  {link.label}
                  <span
                    aria-hidden
                    className={cn(
                      "absolute inset-x-4 -bottom-0.5 h-[3px] origin-center rounded-sm bg-focus transition-transform duration-300 ease-out",
                      isActive ? "scale-x-100" : "scale-x-0"
                    )}
                  />
                </Link>
              );
            })}
            <TutorialReplayButton startLabel="Interactive walkthrough" compact />
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <BookingTourTrigger className="px-2" />
            <Link
              href={contactHref}
              className={buttonClasses({
                variant: "brand-outline",
                size: "lg",
              })}
            >
              Contact us
            </Link>
            <Link
              href={bookHref}
              className={buttonClasses({ variant: "brand", size: "lg" })}
            >
              Book now
            </Link>
          </div>
        </div>

        <BookingTourTrigger className="ml-auto shrink-0 px-2 text-xs lg:hidden" />
        {/* Mobile hamburger */}
        <button
          type="button"
          aria-label="Toggle menu"
          aria-expanded={open}
          aria-controls="storefront-mobile-menu"
          onClick={() => setOpen((v) => !v)}
          className="flex size-10 shrink-0 flex-col items-center justify-center gap-1.5 rounded-lg text-burnt focus-visible:outline-2 focus-visible:outline-focus lg:hidden"
        >
          <span
            className={cn(
              "h-0.5 w-5 rounded bg-current transition-[translate,rotate,opacity] duration-300 ease-out",
              open && "translate-y-2 rotate-45"
            )}
          />
          <span
            className={cn(
              "h-0.5 w-5 rounded bg-current transition-[translate,rotate,opacity] duration-300 ease-out",
              open && "opacity-0"
            )}
          />
          <span
            className={cn(
              "h-0.5 w-5 rounded bg-current transition-[translate,rotate,opacity] duration-300 ease-out",
              open && "-translate-y-2 -rotate-45"
            )}
          />
        </button>
      </div>

      {open && (
        <MobileMenu
          id="storefront-mobile-menu"
          brand={businessName}
          homeHref={homeHref}
          links={navLinks.map((link) => ({ label: link.label, href: link.href, active: activeHref === link.href }))}
          actions={[
            { label: "Contact us", href: contactHref, variant: "brand-outline" },
            { label: "Book now", href: bookHref, variant: "brand" },
          ]}
          footerContent={<TutorialReplayButton startLabel="Interactive walkthrough" onReplay={() => setOpen(false)} />}
          onClose={() => setOpen(false)}
        />
      )}
    </header>
  );
}
