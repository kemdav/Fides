"use client";

import { ServicePhoto } from "./service-photo";
import Link from "next/link";
import { buttonClasses } from "@/components/ui";
import { useScrollAnimation } from "@/lib/hooks/use-scroll-animation";

export interface ServiceCardData {
  /** Category label, e.g. "STYLE & CARE". */
  category: string;
  /** Category accent colour (Tailwind text-color class). */
  categoryColor?: string;
  /** Service display name. */
  name: string;
  /** Duration string, e.g. "45 min". */
  duration: string;
  /** Formatted price, e.g. "₱650". */
  price: string;
  categoryId?: string | null;
  imageSrc: string | null;
  fallbackImageSrc?: string | null;
  /** Booking href for the "Select service" button. */
  href: string;
}

export function ServiceCard({
  category,
  name,
  duration,
  price,
  imageSrc,
  fallbackImageSrc,
  href,
}: ServiceCardData) {
  const { ref, isVisible } = useScrollAnimation({ threshold: 0.2 });

  return (
    <div
      ref={ref as React.RefObject<HTMLDivElement>}
      className="group flex flex-col overflow-hidden rounded-lg border border-line bg-white shadow-sm transition-all duration-500 hover:shadow-xl hover:scale-[1.02] hover:-translate-y-1"
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? "translateY(0)" : "translateY(20px)",
        transition: "opacity 0.6s ease-out, transform 0.6s ease-out, box-shadow 0.3s ease, scale 0.3s ease",
      }}
    >
      <div className="relative overflow-hidden">
        <ServicePhoto
          src={imageSrc}
          fallbackSrc={fallbackImageSrc}
          className="aspect-[2.4/1] w-full transition-transform duration-500 group-hover:scale-110"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
        />
        {/* Overlay gradient on hover */}
        <div className="absolute inset-0 bg-gradient-to-t from-ink/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p
          className="text-xs font-bold uppercase tracking-wider text-burnt transition-colors duration-300 group-hover:text-burnt/80"
        >
          {category}
        </p>
        <h3 className="text-base font-semibold text-ink transition-colors duration-300 group-hover:text-burnt">{name}</h3>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <p className="text-sm text-muted transition-colors duration-300 group-hover:text-ink">
            {duration} · {price}
          </p>
          <Link
            href={href}
            data-tutorial-advance="select-service"
            className={buttonClasses({
              variant: "brand",
              size: "md",
            })}
          >
            Select service
          </Link>
        </div>
      </div>
    </div>
  );
}
