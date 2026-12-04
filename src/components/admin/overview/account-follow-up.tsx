import Link from "next/link";
import { Button, buttonClasses } from "@/components/ui/button";
import { formatDay, type TenantSummary } from "@/features/tenants/model";
import { Icon, type IconName } from "../icon";
import { Surface } from "../primitives";

export function AccountFollowUp({ data, paymentsToReview }: { data: TenantSummary; paymentsToReview: number }) {
  const renewal = data.nextRenewal;
  const suspended = data.counts.suspended;

  const followUps: { icon: IconName; title: string; detail: string; action: string; href: string | null }[] = [
    {
      icon: "card",
      title: "Payments to review",
      detail: paymentsToReview ? `${paymentsToReview} ${paymentsToReview === 1 ? "payment" : "payments"} waiting for verification` : "No payments waiting",
      action: "Review",
      href: paymentsToReview ? "/admin/billing" : null,
    },
    {
      icon: "clock",
      title: "Upcoming renewal",
      detail: renewal ? `${renewal.name} · ${formatDay(renewal.at)}` : "No renewals in the next 7 days",
      action: "Manage",
      href: renewal ? `/admin/tenants/${renewal.id}` : null,
    },
    {
      icon: "lock",
      title: "Restricted account access",
      detail: suspended ? `${suspended} suspended ${suspended === 1 ? "account" : "accounts"}` : "No suspended accounts",
      action: "Review",
      href: suspended ? "/admin/tenants?status=suspended" : null,
    },
  ];

  return (
    <Surface className="flex flex-col gap-3 shadow-card-sm">
      <h2 className="text-base font-semibold leading-6">Account follow-up</h2>
      {followUps.map((item) => (
        <div key={item.title} className="flex min-h-[72px] items-center gap-3">
          <Icon name={item.icon} className="size-6 text-glyph" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="text-sm font-semibold leading-5">{item.title}</p>
            <p className="break-words text-xs text-muted">{item.detail}</p>
          </div>
          {item.href ? (
            <Link href={item.href} className={buttonClasses({ variant: "secondary", size: "formLg", className: "min-w-[104px] shrink-0" })}>
              {item.action}
            </Link>
          ) : (
            <Button variant="secondary" size="formLg" className="min-w-[104px] shrink-0" disabled>
              {item.action}
            </Button>
          )}
        </div>
      ))}
    </Surface>
  );
}
