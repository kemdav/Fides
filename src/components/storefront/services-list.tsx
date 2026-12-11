"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ServiceCard, type ServiceCardData } from "./service-card";
import { SearchInput } from "./search-input";
import { Button } from "@/components/ui/button";
import type { StorefrontServiceCategory } from "@/lib/storefront";
import { EmptyState } from "@/components/ui/empty-state";

export interface ServicesListProps {
  /** All services available for this tenant. */
  services: ServiceCardData[];
  /** Active packages available for this tenant. */
  packages?: ServiceCardData[];
  contactHref?: string;
  categories?: StorefrontServiceCategory[];
}

export function ServicesList({
  services,
  packages = [],
  categories = [],
  contactHref = "#contact",
}: ServicesListProps) {
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const selectedCategory = categories.find(({ id }) => id === categoryId);

  const filtered = useMemo(() => {
    const lower = query.trim().toLowerCase();
    return services.filter((service) =>
      (!selectedCategory || service.categoryId === selectedCategory.id) &&
      (service.name.toLowerCase().includes(lower) || service.category.toLowerCase().includes(lower))
    );
  }, [services, query, selectedCategory]);

  const filteredPackages = useMemo(() => {
    if (!query.trim()) return packages;
    const lower = query.toLowerCase();
    return packages.filter(
      (p) =>
        p.name.toLowerCase().includes(lower) ||
        p.category.toLowerCase().includes(lower)
    );
  }, [packages, query]);

  return (
    <section data-tour="service-list" className="flex flex-1 flex-col bg-powder">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-5 py-10 sm:px-8 sm:py-14 lg:px-[90px] lg:py-20">
        {/* Header: title + search */}
        <div data-tutorial-target="storefront-services" className="flex scroll-mt-24 flex-col gap-5 sm:flex-row sm:items-start sm:justify-between lg:scroll-mt-28">
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-3xl leading-[1.1] text-ink sm:text-4xl">
              Services
            </h1>
            <p className="max-w-[560px] text-sm/6 text-muted">
              A little care, just for you. Choose your service and find a time
              that fits.
            </p>
          </div>
          <SearchInput
            onChange={setQuery}
            className="w-full sm:w-64 lg:w-128"
          />
        </div>

        {categories.length > 0 && (
          <div role="group" aria-label="Service categories" className="mt-6 flex flex-wrap gap-2">
            <Button variant={selectedCategory ? "secondary" : "brand"} size="sm" className="min-h-11"
              aria-pressed={!selectedCategory} onClick={() => setCategoryId(null)}>All</Button>
            {categories.map(({ id, name }) => (
              <Button key={id} variant={selectedCategory?.id === id ? "brand" : "secondary"} size="sm"
                aria-pressed={selectedCategory?.id === id} className="h-auto min-h-11 max-w-full whitespace-normal break-words py-2"
                onClick={() => setCategoryId(id)}>{name}</Button>
            ))}
          </div>
        )}

        {/* Count row */}
        <div className="mt-8 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-ink">All services</h2>
          <span className="text-sm text-muted">
            {filtered.length} {filtered.length === 1 ? "service" : "services"}
          </span>
        </div>

        {/* Cards grid */}
        <div data-tutorial-target="storefront-service-cards" className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((service) => (
            <ServiceCard key={service.href || service.name} {...service} />
          ))}
        </div>

        {filteredPackages.length > 0 && (
          <>
            <div className="mt-10 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-ink">Packages</h2>
              <span className="text-sm text-muted">
                {filteredPackages.length}{" "}
                {filteredPackages.length === 1 ? "package" : "packages"}
              </span>
            </div>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredPackages.map((pkg) => (
                <ServiceCard key={pkg.href || pkg.name} {...pkg} />
              ))}
            </div>
          </>
        )}

        {filtered.length === 0 && filteredPackages.length === 0 && (
          <EmptyState
            title="No services match your search."
            description="Try a different service name or category."
            className="flex-1"
          />
        )}

        {/* Bottom helper row */}
        <div className="mt-auto flex flex-col gap-3 pt-10 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted">
            Select a service to choose your appointment time.
          </p>
          <p>
            <span className="text-muted">Not sure what to choose?</span>{" "}
            <Link
              href={contactHref}
              className="font-medium text-burnt hover:text-burnt-dark"
            >
              Contact us
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
