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
      className="flex flex-col overflow-hidden rounded-lg border border-line bg-white shadow-sm hover:border-burnt/30 hover:shadow-md"
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? "translateY(0)" : "translateY(20px)",
        transition: "opacity 0.6s ease-out, transform 0.6s ease-out, border-color 0.2s ease, box-shadow 0.2s ease",
      }}
    >
      <div className="relative overflow-hidden">
        <ServicePhoto
          src={imageSrc}
          fallbackSrc={fallbackImageSrc}
          className="aspect-[2.4/1] w-full"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
        />
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-burnt">{category}</p>
        <h3 className="text-base font-semibold text-ink">{name}</h3>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <p className="text-sm text-muted">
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
