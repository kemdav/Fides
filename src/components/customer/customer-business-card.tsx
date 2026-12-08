import Link from "next/link";
import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { Surface } from "@/components/admin/primitives";
import { buttonClasses } from "@/components/ui/button";
import { timezoneLabel } from "@/features/customer-appointments/model";
import { useTenant } from "@/providers/tenant-provider";
import { useCustomerDashboard } from "./customer-dashboard-shell";
import { CustomerTenantLogo } from "./customer-tenant-logo";

const contactLinkClasses = "inline-flex items-center rounded-sm underline-offset-4 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glyph max-sm:min-h-10";

export function CustomerBusinessCard(): JSX.Element {
  const tenant = useTenant();
  const { timezone } = useCustomerDashboard();
  const hours = [
    { label: "Mon–Fri", value: tenant.hours_mon_fri?.trim() },
    { label: "Sat", value: tenant.hours_sat?.trim() },
    { label: "Sun", value: tenant.hours_sun?.trim() },
  ].filter(({ value }) => value);
  const phone = tenant.phone?.trim();
  const email = tenant.email?.trim();
  const address = tenant.address?.trim();

  return (
    <Surface aria-labelledby="customer-business" className="flex flex-wrap items-start gap-4 rounded-xl border border-hairline">
      <CustomerTenantLogo />
      <div className="min-w-0 flex-1 basis-56">
        <h2 id="customer-business" className="wrap-anywhere font-display text-2xl leading-tight">{tenant.businessName}</h2>
        <div className="mt-2 flex flex-wrap gap-x-8 gap-y-3">
          {tenant.show_opening_hours !== false && (
            <div className="min-w-0 text-sm text-body">
              <h3 className="font-semibold text-ink">Hours <span className="text-xs font-normal text-muted">· {timezoneLabel(timezone)}</span></h3>
              {hours.length ? (
                <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                  {hours.map(({ label, value }) => (
                    <div key={label} className="flex min-w-0 flex-wrap gap-x-1.5"><dt className="font-semibold">{label}</dt><dd className="wrap-anywhere">{value}</dd></div>
                  ))}
                </dl>
              ) : <p className="mt-1 text-muted">Hours haven’t been listed yet.</p>}
            </div>
          )}
          {tenant.show_contact_details !== false && (
            <div className="min-w-0 text-sm text-body">
              <h3 className="font-semibold text-ink">Contact</h3>
              {phone || email || address ? (
                <address className="mt-1 flex flex-wrap gap-x-3 gap-y-1 wrap-anywhere not-italic">
                  {phone && <a href={`tel:${phone.replace(/\s/g, "")}`} className={contactLinkClasses}>{phone}</a>}
                  {email && <a href={`mailto:${email}`} className={contactLinkClasses}>{email}</a>}
                  {address && (
                    <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
                      target="_blank" rel="noreferrer" className={contactLinkClasses}>{address}</a>
                  )}
                </address>
              ) : <p className="mt-1 text-muted">No contact details listed yet.</p>}
            </div>
          )}
        </div>
      </div>
      <Link href={`/${tenant.slug}/customer/account`} className={buttonClasses({ variant: "outline", className: "w-full sm:w-auto" })}>
        <Icon name="user" className="size-4" /> My Account
      </Link>
    </Surface>
  );
}
