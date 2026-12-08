"use client";

import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/admin/icon";
import { buttonClasses } from "@/components/ui";
import { useState, useEffect } from "react";

export interface StorefrontHeroProps {
  /** Main heading text. */
  heading: string;
  /** Supporting paragraph below the heading. */
  subtitle: string;
  /** CTA button label. */
  ctaLabel: string;
  /** CTA button href. */
  ctaHref: string;
  /** Uploaded homepage cover photo. */
  imageSrc?: string | null;
  showImagePlaceholder?: boolean;
  /** Hero image alt text. */
  imageAlt: string;
}

export function StorefrontHero({
  heading,
  subtitle,
  ctaLabel,
  ctaHref,
  imageSrc,
  imageAlt,
  showImagePlaceholder = false,
}: StorefrontHeroProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const hasImageArea = Boolean(imageSrc) || showImagePlaceholder;
  
  return (
    <section id="home" className="bg-powder">
      <div className="mx-auto flex max-w-[1440px] flex-col-reverse items-center gap-8 px-5 py-10 sm:px-8 md:py-14 lg:flex-row lg:gap-16 lg:px-[90px] lg:py-20">
        {/* Text content */}
        <div 
          className={`flex w-full flex-col gap-4 ${hasImageArea ? "lg:w-1/2" : ""}`}
          style={{
            opacity: mounted ? 1 : 0,
            transform: mounted ? "translateX(0)" : "translateX(-30px)",
            transition: "opacity 0.8s ease-out 0.2s, transform 0.8s ease-out 0.2s",
          }}
        >
          <h1 className="font-display text-3xl leading-[1.1] text-ink sm:text-4xl lg:text-[40px]">
            {heading}
          </h1>
          <p className="max-w-[560px] text-sm/6 text-muted sm:text-base/7">
            {subtitle}
          </p>
          <div className="pt-4">
            <Link
              href={ctaHref}
              className={buttonClasses({ variant: "brand", size: "lg" }) + " transition-transform duration-300 hover:scale-105"}
            >
              {ctaLabel}
            </Link>
          </div>
        </div>

        {hasImageArea && (
          <div 
            className="relative grid aspect-[1.55/1] w-full max-w-[560px] place-items-center overflow-hidden rounded-lg bg-mist lg:w-1/2"
            style={{
              opacity: mounted ? 1 : 0,
              transform: mounted ? "translateX(0) scale(1)" : "translateX(30px) scale(0.95)",
              transition: "opacity 0.8s ease-out 0.4s, transform 0.8s ease-out 0.4s",
            }}
          >
            {imageSrc ? (
              <Image
                src={imageSrc}
                alt={imageAlt}
                fill
                priority
                className="object-cover transition-transform duration-700 hover:scale-105"
                sizes="(max-width: 1024px) 100vw, 50vw"
              />
            ) : (
              <Icon name="gallery" className="size-10 text-glyph" />
            )}
          </div>
        )}
      </div>
    </section>
  );
}


