"use client";

import Image from "next/image";
import type { JSX } from "react";

export function StorefrontAboutHero({
  businessName,
  heading,
  description,
  logoUrl,
  logoInitials,
  showPlaceholders = false,
}: {
  businessName: string;
  heading?: string;
  description?: string | null;
  logoUrl?: string | null;
  logoInitials?: string;
  showPlaceholders?: boolean;
}): JSX.Element {
  const displayInitials = logoInitials?.trim() || businessName.slice(0, 2).toUpperCase();

  return (
    <section
      aria-labelledby="about-heading"
      className="relative overflow-hidden border-b border-hairline bg-powder"
    >
      {/*
        Subtle radial wash — stays behind all content.
        Uses --color-burnt (the tenant accent) which is always defined
        and already readable in the system (it's the same value tenantColorStyle maps from accentColor).
      */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 72% 90% at 50% 110%, color-mix(in srgb, var(--color-burnt) 10%, transparent) 0%, transparent 70%)",
        }}
      />

      {/* Fine diagonal texture — matches the page background so it recedes naturally */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(45deg, var(--color-ink) 0, var(--color-ink) 1px, transparent 0, transparent 50%)",
          backgroundSize: "24px 24px",
        }}
      />

      {/* Pulsing rings centred on the medallion — tinted with the accent colour */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2"
        style={{ marginTop: "clamp(72px, 10vw, 108px)" }}
      >
        <span className="about-hero-ring about-hero-ring-1" />
        <span className="about-hero-ring about-hero-ring-2" />
        <span className="about-hero-ring about-hero-ring-3" />
      </div>

      {/* Main content — centred column */}
      <div className="relative z-10 mx-auto flex max-w-[1440px] flex-col items-center gap-8 px-5 py-14 text-center sm:px-8 sm:py-18 lg:gap-10 lg:px-[90px] lg:py-20">

        {/* ── Logo medallion ── */}
        <div className="about-hero-medallion relative flex shrink-0 items-center justify-center">
          {/* Outer decorative ring — hairline, same as page borders */}
          <span
            aria-hidden="true"
            className="absolute rounded-full border border-hairline"
            style={{ inset: "-14px" }}
          />
          {/* Accent glow ring — references --color-burnt so it matches the palette */}
          <span
            aria-hidden="true"
            className="absolute rounded-full"
            style={{
              inset: "-3px",
              boxShadow:
                "0 0 0 1px color-mix(in srgb, var(--color-burnt) 35%, transparent)",
            }}
          />

          {/*
            Badge container — mirrors the brand badge in the branding tab:
            background = --color-ink (always readable as a dark fill)
            accent ring and initials text use --color-burnt so the accent is visible
          */}
          <div
            className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border border-black/10 font-display shadow-card sm:h-28 sm:w-28"
            style={{
              background:
                "linear-gradient(145deg, color-mix(in srgb, var(--color-burnt) 18%, var(--color-ink)) 0%, var(--color-ink) 100%)",
              boxShadow:
                "0 6px 32px color-mix(in srgb, var(--color-burnt) 22%, transparent), 0 2px 8px rgb(0 0 0 / 0.5)",
            }}
          >
            {logoUrl ? (
              <Image
                src={logoUrl}
                alt={`${businessName} logo`}
                fill
                unoptimized
                className="object-contain p-3"
              />
            ) : (
              <span
                className="font-display text-3xl font-bold leading-none tracking-tight sm:text-4xl"
                style={{ color: "var(--color-on-burnt, var(--color-powder))" }}
                aria-label={businessName}
              >
                {displayInitials}
              </span>
            )}
          </div>
        </div>

        {/* ── Text block ── */}
        <div className="about-hero-text min-w-0 max-w-2xl">
          {/* Eyebrow — uses text-burnt so it picks up the merchant accent */}
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-burnt">
            About us
          </p>

          <h1
            id="about-heading"
            className="font-display text-4xl leading-[1.05] text-ink wrap-anywhere sm:text-5xl lg:text-6xl"
          >
            {heading || businessName}
          </h1>

          {description?.trim() ? (
            <p className="mx-auto mt-5 max-w-xl whitespace-pre-wrap text-sm/7 text-muted wrap-anywhere sm:text-base/8">
              {description}
            </p>
          ) : showPlaceholders ? (
            <p className="mx-auto mt-5 max-w-sm rounded-lg border border-dashed border-outline bg-mist px-4 py-3 text-sm text-muted">
              Your business introduction
            </p>
          ) : null}
        </div>

        {/* ── Decorative rule — accent diamond flanked by hairlines ── */}
        <div aria-hidden="true" className="about-hero-divider flex w-full max-w-xs items-center gap-4 sm:max-w-sm">
          <span className="h-px flex-1" style={{ background: "var(--color-line)" }} />
          <span
            className="block h-1.5 w-1.5 rotate-45 rounded-sm bg-burnt"
          />
          <span className="h-px flex-1" style={{ background: "var(--color-line)" }} />
        </div>
      </div>

      {/* ── Keyframe animations ── */}
      <style>{`
        @keyframes about-ring-pulse {
          0%   { transform: translate(-50%, -50%) scale(0.7);  opacity: 0.22; }
          65%  { opacity: 0.06; }
          100% { transform: translate(-50%, -50%) scale(2.6);  opacity: 0; }
        }
        .about-hero-ring {
          position: absolute;
          top: 50%;
          left: 50%;
          display: block;
          width: 180px;
          height: 180px;
          border-radius: 50%;
          border: 1px solid color-mix(in srgb, var(--color-burnt, #c35000) 38%, transparent);
          animation: about-ring-pulse 3.8s ease-out infinite;
        }
        .about-hero-ring-1 { animation-delay: 0s;    }
        .about-hero-ring-2 { animation-delay: 1.26s; }
        .about-hero-ring-3 { animation-delay: 2.53s; }

        @keyframes about-medallion-in {
          from { opacity: 0; transform: scale(0.72) translateY(10px); }
          to   { opacity: 1; transform: scale(1)    translateY(0);    }
        }
        .about-hero-medallion {
          animation: about-medallion-in 0.65s cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }

        @keyframes about-text-in {
          from { opacity: 0; transform: translateY(18px); }
          to   { opacity: 1; transform: translateY(0);    }
        }
        .about-hero-text {
          animation: about-text-in 0.55s cubic-bezier(0.22, 1, 0.36, 1) 0.22s both;
        }

        @keyframes about-divider-in {
          from { opacity: 0; transform: scaleX(0.3); }
          to   { opacity: 1; transform: scaleX(1);   }
        }
        .about-hero-divider {
          animation: about-divider-in 0.45s ease-out 0.44s both;
        }
      `}</style>
    </section>
  );
}
