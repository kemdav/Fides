import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { JSX } from "react";
import { PageHeading, Surface } from "@/components/admin/primitives";
import { CustomerAppointmentsView } from "@/components/customer/appointments/customer-appointments-view";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { CustomerAppointmentRulesDto } from "@/features/customer-appointments/mappers";
import { listCustomerAppointments } from "@/features/customer-appointments/service";
import { getManilaTodayKey, MANILA_TIMEZONE } from "@/lib/date-utils";
import { isSitePublic } from "@/lib/storefront/visibility";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "My Bookings",
  robots: { index: false, follow: false },
};

const FALLBACK_RULES: CustomerAppointmentRulesDto = {
  timezone: MANILA_TIMEZONE,
  bookingLeadTimeMinutes: 0,
  maxAdvanceDays: 60,
  cancellationWindowHours: 24,
  rescheduleWindowHours: 24,
  cancellationPolicyNotes: null,
  autoConfirm: false,
};

export default async function CustomerAppointmentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ state?: string | string[]; booking?: string | string[] }>;
}): Promise<JSX.Element> {
  const [{ slug }, { state, booking }] = await Promise.all([params, searchParams]);
  const tenant = await getTenantBySlug(slug);
  if (!tenant || !isSitePublic(tenant.status, tenant.is_published)) {
    notFound();
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const loginHref = `/${slug}/login?redirect=${encodeURIComponent(`/${slug}/customer/appointments`)}`;
    return (
      <div className="flex min-w-0 flex-col gap-5">
        <PageHeading
          title="My Bookings"
          description="Manage your bookings, check-in passes, and receipts."
        />
        <Surface className="border border-hairline text-center">
          <EmptyState
            compact
            title="Sign in to view your bookings"
            description={`Sign in to your ${tenant.display_name ?? tenant.name} customer account to view upcoming appointments, check-in passes, and receipts.`}
          />
          <div className="flex flex-wrap justify-center gap-2">
            <Link href={loginHref} className={buttonClasses({ variant: "brand" })}>
              Sign in
            </Link>
            <Link href={`/${slug}/book`} className={buttonClasses({ variant: "outline" })}>
              Book appointment
            </Link>
          </div>
        </Surface>
      </div>
    );
  }

  const result = await listCustomerAppointments(supabase, user.id, tenant.id);

  return (
    <CustomerAppointmentsView
      tenantId={tenant.id}
      today={getManilaTodayKey()}
      initialBookings={result.ok ? result.value.appointments : []}
      rules={result.ok ? result.value.rules : FALLBACK_RULES}
      initialError={state === "error" || !result.ok}
      focusBookingId={typeof booking === "string" ? booking : undefined}
    />
  );
}
