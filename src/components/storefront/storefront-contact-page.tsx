"use client";

import Image from "next/image";
import { useActionState, useState, useEffect } from "react";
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
import { useScrollAnimation, useStaggeredAnimation } from "@/lib/hooks/use-scroll-animation";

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
  const [mounted, setMounted] = useState(false);

  const formSection = useScrollAnimation({ threshold: 0.1 });
  const detailsSection = useScrollAnimation({ threshold: 0.1 });
  const ctaSection = useScrollAnimation({ threshold: 0.2 });

  useEffect(() => {
    setMounted(true);
  }, []);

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
          <div
            style={{
              opacity: mounted ? 1 : 0,
              transform: mounted ? "translateY(0)" : "translateY(20px)",
              transition: "opacity 0.8s ease-out 0.2s, transform 0.8s ease-out 0.2s",
            }}
          >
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
          <div 
            className="relative aspect-[1.55/1] overflow-hidden rounded-lg"
            style={{
              opacity: mounted ? 1 : 0,
              transform: mounted ? "translateY(0) scale(1)" : "translateY(20px) scale(0.95)",
              transition: "opacity 0.8s ease-out 0.4s, transform 0.8s ease-out 0.4s",
            }}
          >
            <Image
              src={heroPhotoUrl}
              alt={heroPhotoAlt}
              fill
              priority
              className="object-cover transition-transform duration-700 hover:scale-105"
              sizes="(max-width: 1024px) 100vw, 50vw"
            />
          </div>
        </div>
      </section>

      <section 
        ref={formSection.ref as React.RefObject<HTMLElement>}
        className="bg-white"
        style={{
          opacity: formSection.isVisible ? 1 : 0,
          transform: formSection.isVisible ? "translateY(0)" : "translateY(30px)",
          transition: "opacity 0.8s ease-out, transform 0.8s ease-out",
        }}
      >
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
                  maxLength={120}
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
                  maxLength={254}
                  placeholder="juan@gmail.com"
                  disabled={isPending}
                  className={cn(inputClasses(), "mt-2")}
                />
              </label>
              <label className="text-base/6 text-ink">
                Phone
                <input
                  name="phone"
                  maxLength={30}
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
                  maxLength={2000}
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

      <section 
        ref={detailsSection.ref as React.RefObject<HTMLElement>}
        aria-labelledby="contact-direct-details" 
        className="border-t border-line bg-powder"
        style={{
          opacity: detailsSection.isVisible ? 1 : 0,
          transform: detailsSection.isVisible ? "translateY(0)" : "translateY(30px)",
          transition: "opacity 0.8s ease-out, transform 0.8s ease-out",
        }}
      >
        <div className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8 sm:py-14 lg:px-[90px] lg:py-16">
          <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start lg:gap-16">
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
                className="group block overflow-hidden rounded-2xl bg-white shadow-card transition-all hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-glyph self-start"
              >
                {/* ── Map canvas ── */}
                <div
                  aria-hidden="true"
                  className="relative overflow-hidden transition-transform duration-500 group-hover:scale-[1.02]"
                  style={{ height: 280, background: "linear-gradient(135deg, #e3d5be 0%, #d8c8ad 100%)" }}
                >
                  {/* Organic contour lines — topographic feel */}
                  <svg className="absolute inset-0 h-full w-full opacity-20" viewBox="0 0 400 280" preserveAspectRatio="none">
                    <path
                      d="M-20,80 Q100,60 200,70 T420,80"
                      fill="none"
                      stroke="#b8a68a"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M-20,140 Q120,130 220,135 T420,145"
                      fill="none"
                      stroke="#b8a68a"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M-20,200 Q80,190 180,195 T420,205"
                      fill="none"
                      stroke="#b8a68a"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M-20,110 Q150,95 250,105 T420,110"
                      fill="none"
                      stroke="#c4b39a"
                      strokeWidth="1"
                    />
                    <path
                      d="M-20,170 Q110,160 230,168 T420,175"
                      fill="none"
                      stroke="#c4b39a"
                      strokeWidth="1"
                    />
                  </svg>

                  {/* Urban fabric — building footprints with varied angles */}
                  <div className="absolute left-[8%] top-[12%] h-16 w-20 rounded-sm bg-[#cdbfaa]" style={{ transform: "rotate(-8deg)", opacity: 0.75 }} />
                  <div className="absolute left-[25%] top-[8%] h-14 w-14 rounded-sm bg-[#cdbfaa]" style={{ transform: "rotate(12deg)", opacity: 0.7 }} />
                  <div className="absolute left-[58%] top-[14%] h-18 w-24 rounded-sm bg-[#cdbfaa]" style={{ transform: "rotate(-4deg)", opacity: 0.75 }} />
                  <div className="absolute left-[78%] top-[10%] h-20 w-16 rounded-sm bg-[#cdbfaa]" style={{ transform: "rotate(6deg)", opacity: 0.7 }} />
                  <div className="absolute left-[12%] top-[58%] h-16 w-18 rounded-sm bg-[#cdbfaa]" style={{ transform: "rotate(3deg)", opacity: 0.75 }} />
                  <div className="absolute left-[66%] top-[62%] h-18 w-22 rounded-sm bg-[#cdbfaa]" style={{ transform: "rotate(-6deg)", opacity: 0.75 }} />
                  
                  {/* Parks / green spaces */}
                  <div className="absolute left-[42%] top-[22%] h-14 w-16 rounded-lg bg-[#b8c9a8]/60" style={{ transform: "rotate(-12deg)" }} />
                  <div className="absolute left-[6%] top-[74%] h-12 w-20 rounded-lg bg-[#b8c9a8]/60" style={{ transform: "rotate(8deg)" }} />

                  {/* Main arterial — curved diagonal road */}
                  <div
                    className="absolute bg-white"
                    style={{
                      left: "-5%",
                      top: "32%",
                      width: "110%",
                      height: 20,
                      transform: "rotate(-8deg)",
                      boxShadow: "0 2px 4px rgba(0,0,0,0.08), inset 0 1px 0 rgba(0,0,0,0.04)",
                      borderRadius: "2px",
                    }}
                  />

                  {/* Crossing avenue */}
                  <div
                    className="absolute bg-white"
                    style={{
                      left: "48%",
                      top: "-6%",
                      width: 14,
                      height: "112%",
                      transform: "rotate(10deg)",
                      boxShadow: "0 2px 4px rgba(0,0,0,0.08), inset 0 1px 0 rgba(0,0,0,0.04)",
                      borderRadius: "2px",
                    }}
                  />

                  {/* River / waterfront curve */}
                  <svg className="absolute inset-0 h-full w-full" viewBox="0 0 400 280" preserveAspectRatio="none">
                    <path
                      d="M -40,240 Q 100,220 200,230 T 440,250"
                      fill="none"
                      stroke="#a8b8c8"
                      strokeWidth="18"
                      opacity="0.4"
                    />
                  </svg>

                  {/* Pin with 3D effect */}
                  <div
                    className="absolute"
                    style={{ left: "54%", top: "40%", transform: "translate(-50%, -50%)" }}
                  >
                    {/* Subtle glow around pin group */}
                    <span
                      className="absolute rounded-full"
                      style={{
                        width: 56,
                        height: 56,
                        top: "50%",
                        left: "50%",
                        transform: "translate(-50%, -50%)",
                        background: "radial-gradient(circle, var(--color-burnt, #c35000) 0%, transparent 70%)",
                        opacity: 0.15,
                      }}
                    />
                    
                    {/* Pin base shadow */}
                    <span
                      className="absolute rounded-full"
                      style={{
                        width: 28,
                        height: 10,
                        top: "calc(50% + 18px)",
                        left: "50%",
                        transform: "translateX(-50%)",
                        background: "radial-gradient(ellipse, rgba(0,0,0,0.3) 0%, transparent 70%)",
                        filter: "blur(3px)",
                      }}
                    />
                    
                    {/* Pin body — 3D teardrop shape */}
                    <div
                      className="absolute"
                      style={{
                        width: 28,
                        height: 36,
                        top: "50%",
                        left: "50%",
                        transform: "translate(-50%, -50%) rotate(-45deg)",
                        background: "linear-gradient(145deg, var(--color-burnt, #c35000) 0%, color-mix(in srgb, var(--color-burnt, #c35000) 80%, black) 100%)",
                        borderRadius: "50% 50% 50% 0",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.3), inset -2px -2px 4px rgba(0,0,0,0.2)",
                      }}
                    >
                      {/* Highlight shine */}
                      <span
                        className="absolute rounded-full bg-white"
                        style={{
                          width: 8,
                          height: 8,
                          top: "20%",
                          left: "30%",
                          opacity: 0.4,
                        }}
                      />
                    </div>
                  </div>

                  {/* Address overlay — frosted glass card in top-right */}
                  <div
                    className="absolute overflow-hidden rounded-xl"
                    style={{
                      top: 12,
                      right: 12,
                      maxWidth: "calc(100% - 24px)",
                      backdropFilter: "blur(12px)",
                      WebkitBackdropFilter: "blur(12px)",
                      background: "rgba(255, 255, 255, 0.92)",
                      boxShadow: "0 8px 24px rgba(0,0,0,0.12), 0 2px 6px rgba(0,0,0,0.08)",
                      border: "1px solid rgba(255,255,255,0.6)",
                    }}
                  >
                    <div className="px-3 py-2.5">
                      <div className="flex items-start gap-2">
                        <div
                          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                          style={{ background: "var(--color-burnt, #c35000)" }}
                        >
                          <svg className="h-3 w-3 text-white" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
                          </svg>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold leading-tight text-ink">Our location</p>
                          {locationLabel && (
                            <p
                              className="mt-1 text-xs leading-tight text-muted"
                              style={{
                                maxWidth: 200,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                display: "-webkit-box",
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: "vertical",
                              }}
                            >
                              {locationLabel}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ── Footer ── compact inline attribution + CTA */}
                <div className="flex items-center justify-between gap-3 border-t border-hairline bg-white px-4 py-3">
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#4285F4] text-[8px] font-bold leading-none text-white">G</span>
                    <span className="font-medium">Powered by Google Maps</span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-burnt px-3 py-1.5 text-xs font-semibold text-on-burnt transition-transform group-hover:scale-105">
                    Get directions
                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 19.5 15-15m0 0H8.25m11.25 0v11.25" />
                    </svg>
                  </span>
                </div>
              </a>
            ) : (
              <div
                className="flex items-center justify-center rounded-2xl border-2 border-dashed border-outline bg-powder text-center self-start"
                style={{ height: 280 }}
              >
                <div className="px-6">
                  <div
                    className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full"
                    style={{ background: "var(--color-mist)" }}
                  >
                    <svg className="h-6 w-6 text-glyph" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
                    </svg>
                  </div>
                  <p className="font-semibold text-ink">No location set</p>
                  <p className="mt-1.5 max-w-[200px] text-xs leading-relaxed text-muted">
                    Add your business address to display a map and directions for customers.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <section 
        ref={ctaSection.ref as React.RefObject<HTMLElement>}
        className="bg-white"
        style={{
          opacity: ctaSection.isVisible ? 1 : 0,
          transform: ctaSection.isVisible ? "translateY(0)" : "translateY(30px)",
          transition: "opacity 0.8s ease-out, transform 0.8s ease-out",
        }}
      >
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
              }) + " transition-transform duration-300 hover:scale-105"}
            >
              View services
            </a>
            <a
              href={resolvedBookingHref}
              className={buttonClasses({ variant: "brand", size: "lg" }) + " transition-transform duration-300 hover:scale-105"}
            >
              Book an appointment
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}

function GuidanceCard({ title, description, index }: { title: string; description: string; index: number }) {
  const { ref, isVisible, delay } = useStaggeredAnimation(index, { threshold: 0.4, triggerOnce: false });

  return (
    <div 
      ref={ref as React.RefObject<HTMLDivElement>}
      className="mt-6 border-t border-line pt-4"
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? "translateY(0)" : "translateY(15px)",
        transition: `opacity 0.5s ease-out ${delay}ms, transform 0.5s ease-out ${delay}ms`,
      }}
    >
      <span className="block h-px w-10 bg-burnt" />
      <h3 className="mt-3 text-base font-semibold text-ink">
        {title}
      </h3>
      <p className="mt-2">{description}</p>
    </div>
  );
}
