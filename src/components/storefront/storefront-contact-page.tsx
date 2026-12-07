"use client";

import Image from "next/image";
import { useActionState, useState } from "react";
import { buttonClasses, inputClasses, SelectField } from "@/components/ui";
import { cn } from "@/lib/utils";
import {
  submitContactForm,
  type ContactFormState,
} from "@/app/(site)/[slug]/contact/actions";
import {
  contactWeekdays,
  type ContactPageContent,
  type ContactWeekday,
} from "@/lib/validations/website-settings";

const topicOptions = ["Services", "Booking", "General question"];
const legacyWeekdayHours = (hours: string | null | undefined): string => hours?.trim() ?? "";

function formatTime(value: string): string {
  const [hoursPart, minutes] = value.split(":");
  const hours = Number(hoursPart);
  if (!Number.isInteger(hours) || !minutes) return value;
  return `${hours % 12 || 12}:${minutes} ${hours < 12 ? "AM" : "PM"}`;
}

function formatDayRanges(days: readonly ContactWeekday[]): string {
  const selectedDays = contactWeekdays.filter((day) => days.includes(day));
  const firstDay = selectedDays[0];
  if (!firstDay) return "";
  const ranges: string[] = [];
  let start = firstDay;
  let previous = firstDay;

  for (const day of selectedDays.slice(1)) {
    if (contactWeekdays.indexOf(day) !== contactWeekdays.indexOf(previous) + 1) {
      ranges.push(start === previous ? start : `${start} – ${previous}`);
      start = day;
    }
    previous = day;
  }
  ranges.push(start === previous ? start : `${start} – ${previous}`);
  return ranges.join(", ");
}

const initialState: ContactFormState = {
  success: false,
};

export interface StorefrontContactPageProps {
  tenantId: string;
  tenantSlug: string;
  businessName?: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  hoursMonFri?: string | null;
  hoursSat?: string | null;
  hoursSun?: string | null;
  contactPage?: ContactPageContent;
  servicesHref?: string;
  bookingHref?: string;
}

export function StorefrontContactPage({
  tenantId,
  tenantSlug,
  businessName = "Our Studio",
  email,
  phone,
  address,
  hoursMonFri,
  hoursSat,
  hoursSun,
  contactPage,
  servicesHref = "#services",
  bookingHref,
}: StorefrontContactPageProps) {
  const [topic, setTopic] = useState("");
  const [topicError, setTopicError] = useState(false);

  const [state, formAction, isPending] = useActionState(
    submitContactForm,
    initialState,
  );
  const heroHeading = contactPage?.heroHeading ?? "A little conversation.\nA little more care.";
  const heroDescription =
    contactPage?.heroDescription ??
    "Have a question about our services or your visit? Tell us what's on your mind. We're here to help you find the care that feels right for you.";
  const heroPhotoUrl = contactPage?.heroPhotoUrl?.trim() || "/images/storefront/hero Image.png";
  const heroPhotoAlt =
    contactPage?.heroPhotoAlt?.trim() || `${businessName} appointment booking on a phone`;
  const directEmail = email?.trim() || null;
  const directPhone = phone?.trim() || null;
  const directAddress = address?.trim() || null;
  const configuredHours = contactPage?.openingHours
    ? contactPage.openingHours.flatMap((schedule) =>
        schedule.days.map((day) => ({
          day,
          hours: schedule.isClosed
            ? "Closed"
            : schedule.customHours?.trim() || `${formatTime(schedule.opensAt)} – ${formatTime(schedule.closesAt)}`,
        })),
      )
    : contactWeekdays.map((day, index) => ({
        day,
        hours: legacyWeekdayHours(index < 5 ? hoursMonFri : index === 5 ? hoursSat : hoursSun),
      }));
  const openingHours: { id: string; days: ContactWeekday[]; hours: string }[] = [];
  for (const day of contactWeekdays) {
    const hours = configuredHours.find((entry) => entry.day === day)?.hours.trim();
    if (!hours) continue;
    const previous = openingHours[openingHours.length - 1];
    if (previous?.hours === hours) {
      const previousDay = previous.days[previous.days.length - 1];
      if (previousDay && contactWeekdays.indexOf(day) === contactWeekdays.indexOf(previousDay) + 1) {
        previous.days.push(day);
        continue;
      }
    }
    openingHours.push({ id: day.toLowerCase(), days: [day], hours });
  }
  const detailsHeading = contactPage?.detailsHeading?.trim() || "Contact Information";
  const detailsDescription = contactPage?.detailsDescription?.trim();
  const ctaHeading = contactPage?.ctaHeading?.trim() || "Ready for a little time for yourself?";
  const ctaDescription =
    contactPage?.ctaDescription?.trim() ||
    "No need to send an enquiry to book. Explore our services, see prices and durations, and choose a time that works for you.";
  const resolvedBookingHref = bookingHref || servicesHref;
  const mapQuery = contactPage?.locationLatitude !== undefined && contactPage.locationLongitude !== undefined
    ? `${contactPage.locationLatitude},${contactPage.locationLongitude}`
    : directAddress;
  const locationLabel = directAddress || (
    contactPage?.locationLatitude !== undefined && contactPage.locationLongitude !== undefined
      ? `${contactPage.locationLatitude.toFixed(6)}, ${contactPage.locationLongitude.toFixed(6)}`
      : null
  );
  const mapsHref = mapQuery
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`
    : null;

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (!topic) {
      event.preventDefault();
      setTopicError(true);
      return;
    }
    setTopicError(false);
  }

  return (
    <main className="flex-1">
      <section className="bg-powder">
        <div className="mx-auto grid max-w-[1440px] items-center gap-9 px-5 py-9 sm:px-8 sm:py-12 lg:grid-cols-2 lg:gap-16 lg:px-[90px] lg:py-16">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-burnt">
              Contact us
            </p>
            <h1 className="mt-3 max-w-[430px] whitespace-pre-line font-display text-3xl leading-[1.1] text-ink sm:text-[40px]">
              {heroHeading}
            </h1>
            <p className="mt-5 max-w-[565px] text-sm/6 text-muted sm:text-base/7">
              {heroDescription}
            </p>
          </div>
          <div className="relative aspect-[1.55/1] overflow-hidden rounded-lg">
            <Image
              src={heroPhotoUrl}
              alt={heroPhotoAlt}
              fill
              priority
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 50vw"
            />
          </div>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto grid max-w-[1440px] gap-12 px-5 py-8 sm:px-8 sm:py-12 lg:grid-cols-[1.2fr_0.8fr] lg:gap-20 lg:px-[90px] lg:py-16">
          <div>
            <h2 className="font-display text-3xl text-ink sm:text-[32px]">
              Send us a message
            </h2>
            <p className="mt-3 text-sm/6 text-muted">
              A question, a preference, or a little guidance — start here.
            </p>
            <p className="mt-3 text-sm/6 text-muted">
              All fields are required unless marked optional.
            </p>
            <form
              action={formAction}
              onSubmit={handleFormSubmit}
              className="mt-7 grid gap-5 sm:grid-cols-2"
            >
              {/* Hidden inputs to scope inquiry to active tenant */}
              <input type="hidden" name="tenantId" value={tenantId} />
              <input type="hidden" name="tenantSlug" value={tenantSlug} />
              <input type="hidden" name="topic" value={topic} />

              <label className="text-base/6 text-ink">
                Name*
                <input
                  required
                  name="name"
                  placeholder="Juan Dela Cruz"
                  disabled={isPending}
                  className={cn(inputClasses(), "mt-2")}
                />
              </label>
              <label className="text-base/6 text-ink">
                Email*
                <input
                  required
                  type="email"
                  name="email"
                  placeholder="juan@gmail.com"
                  disabled={isPending}
                  className={cn(inputClasses(), "mt-2")}
                />
              </label>
              <label className="text-base/6 text-ink">
                Phone
                <input
                  name="phone"
                  placeholder="09123456789"
                  disabled={isPending}
                  className={cn(inputClasses(), "mt-2")}
                />
              </label>
              <div className="text-base/6 text-ink">
                <label htmlFor="storefront-topic">Service/topic*</label>
                <SelectField
                  id="storefront-topic"
                  className="mt-2"
                  disabled={isPending}
                  value={topic}
                  placeholder="Select a topic"
                  options={topicOptions.map((option) => ({ value: option, label: option }))}
                  onChange={(next) => {
                    setTopic(next);
                    setTopicError(false);
                  }}
                />
                {topicError && (
                  <p className="mt-1 text-sm text-burnt">
                    Please choose a service or topic.
                  </p>
                )}
              </div>
              <label className="text-base/6 text-ink sm:col-span-2">
                Message*
                <textarea
                  required
                  name="message"
                  placeholder="How can we help you?"
                  disabled={isPending}
                  className={cn(inputClasses(false, true), "mt-2 min-h-32")}
                />
              </label>
              <p className="text-sm/6 text-muted sm:col-span-2">
                Please share only what&apos;s needed for your enquiry. Avoid
                including sensitive personal or payment information.
              </p>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={isPending}
                  className={buttonClasses({
                    variant: "brand",
                    size: "lg",
                    className: isPending ? "opacity-75 cursor-not-allowed" : "",
                  })}
                >
                  {isPending ? "Sending…" : "Send message"}
                </button>

                {state.success && (
                  <p className="mt-3 text-sm font-medium text-success">
                    {state.message || "Thanks — we'll be in touch soon."}
                  </p>
                )}
                {state.error && (
                  <p className="mt-3 text-sm font-medium text-burnt">
                    {state.error}
                  </p>
                )}
              </div>
            </form>
          </div>

          <div className="text-sm/6 text-muted">
            <p className="text-xs font-bold uppercase tracking-wider text-burnt">
              A little guidance
            </p>
            <h2 className="mt-3 font-display text-2xl text-ink">
              Not sure where to start?
            </h2>
            <p className="mt-4">
              A few details can help us understand what you need.
            </p>
            {[
              [
                "Finding the right service",
                "Share what you’re looking for or how you’d like to feel. We can help you explore your options.",
              ],
              [
                "Questions about your visit",
                "Let us know which service you have in mind, along with any preferences or questions.",
              ],
              [
                "An existing appointment",
                "Include the name used for your booking, the service, and your appointment details so we have the context.",
              ],
            ].map(([title, description]) => (
              <div key={title} className="mt-6 border-t border-line pt-4">
                <span className="block h-px w-10 bg-burnt" />
                <h3 className="mt-3 text-base font-semibold text-ink">
                  {title}
                </h3>
                <p className="mt-2">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="contact-direct-details" className="border-t border-line bg-powder">
        <div className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8 sm:py-14 lg:px-[90px] lg:py-16">
          <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-burnt">
                Reach us directly
              </p>
              <h2 id="contact-direct-details" className="mt-2 font-display text-3xl text-ink sm:text-[32px]">
                {detailsHeading}
              </h2>
              {detailsDescription && <p className="mt-3 text-sm/6 text-muted">{detailsDescription}</p>}
              {directEmail || directPhone || locationLabel || openingHours.length > 0 ? (
                <dl className="mt-6 space-y-5">
                  {directEmail && (
                    <div>
                      <dt className="text-xs font-bold uppercase tracking-wider text-muted">Email</dt>
                      <dd className="mt-1">
                        <a
                          href={`mailto:${directEmail}`}
                          className="break-all text-sm font-medium text-ink underline-offset-4 hover:text-burnt hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glyph"
                        >
                          {directEmail}
                        </a>
                      </dd>
                    </div>
                  )}
                  {directPhone && (
                    <div>
                      <dt className="text-xs font-bold uppercase tracking-wider text-muted">Phone</dt>
                      <dd className="mt-1">
                        <a
                          href={`tel:${directPhone.replace(/\s/g, "")}`}
                          className="text-sm font-medium text-ink underline-offset-4 hover:text-burnt hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glyph"
                        >
                          {directPhone}
                        </a>
                      </dd>
                    </div>
                  )}
                  {locationLabel && (
                    <div>
                      <dt className="text-xs font-bold uppercase tracking-wider text-muted">Location</dt>
                      <dd className="mt-1 text-sm font-medium text-ink">{locationLabel}</dd>
                    </div>
                  )}
                  {openingHours.length > 0 && (
                    <div>
                      <dt className="text-xs font-bold uppercase tracking-wider text-muted">Opening hours</dt>
                      <dd className="mt-2">
                        <dl className="space-y-2">
                          {openingHours.map(({ id, days, hours }) => (
                            <div key={id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
                              <dt className="font-medium text-ink">{formatDayRanges(days)}</dt>
                              <dd className="text-muted">{hours}</dd>
                            </div>
                          ))}
                        </dl>
                      </dd>
                    </div>
                  )}
                </dl>
              ) : (
                <p className="mt-5 text-sm/6 text-muted">
                  Direct contact details haven&apos;t been added yet.
                </p>
              )}
            </div>

            {mapsHref ? (
              <a
                href={mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${locationLabel} in Google Maps (opens in a new tab)`}
                className="group overflow-hidden rounded-xl border border-outline bg-white shadow-sm transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-glyph"
              >
                <div aria-hidden="true" className="relative h-48 overflow-hidden border-b border-outline bg-sand-200 sm:h-56">
                  <div className="absolute inset-0 opacity-75 [background-image:linear-gradient(to_right,var(--color-sand-line)_1px,transparent_1px),linear-gradient(to_bottom,var(--color-sand-line)_1px,transparent_1px)] [background-size:36px_36px]" />
                  <div className="absolute left-[-8%] top-[35%] h-4 w-[116%] -rotate-[13deg] rounded-full border-y border-sand-400 bg-white shadow-sm" />
                  <div className="absolute left-[47%] top-[-18%] h-[136%] w-3 rotate-[18deg] rounded-full border-x border-sand-400 bg-white shadow-sm" />
                  <div className="absolute left-[5%] top-[73%] h-2 w-[90%] rotate-[5deg] rounded-full bg-sand-300" />
                  <div className="absolute left-[59%] top-[39%] flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-burnt/15 ring-1 ring-burnt/30">
                    <span className="size-4 rounded-full border-[3px] border-white bg-burnt shadow-sm" />
                  </div>
                  <div className="absolute bottom-4 left-4 max-w-[calc(100%-2rem)] rounded-lg border border-outline bg-white px-3 py-2 shadow-md">
                    <p className="text-xs font-semibold text-ink">Business location</p>
                    <p className="mt-0.5 max-w-[260px] truncate text-xs text-muted">{locationLabel}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-hairline bg-white px-4 py-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted">Google Maps</span>
                  <span className="shrink-0 rounded-full bg-brand-tint px-3 py-1.5 text-xs font-semibold text-burnt group-hover:underline">
                    Get directions <span aria-hidden="true">↗</span>
                  </span>
                </div>
              </a>
            ) : (
              <div className="flex min-h-48 items-center justify-center rounded-xl border border-dashed border-outline bg-powder px-6 py-10 text-center sm:min-h-56">
                <div>
                  <p className="font-display text-xl text-ink">Location map</p>
                  <p className="mt-2 max-w-sm text-sm/6 text-muted">
                    A map and directions will appear here once the business address is added.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-5 py-8 sm:px-8 sm:py-10 lg:flex-row lg:items-center lg:justify-between lg:px-[90px] lg:py-12">
          <div>
            <h2 className="font-display text-3xl text-ink">
              {ctaHeading}
            </h2>
            <p className="mt-3 max-w-[560px] text-base/7 text-muted">
              {ctaDescription}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href={servicesHref}
              className={buttonClasses({
                variant: "brand-outline",
                size: "lg",
              })}
            >
              View services
            </a>
            <a
              href={resolvedBookingHref}
              className={buttonClasses({ variant: "brand", size: "lg" })}
            >
              Book an appointment
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
