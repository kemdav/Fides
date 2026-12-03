"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { tenantHistoryAction, tenantInvoicesAction } from "@/app/actions/admin";
import { Button, buttonClasses } from "@/components/ui/button";
import { billingLabels, formatDay, formatMoney, isRenewingSoon, type PlanOption, type TenantDetail } from "@/features/tenants/model";
import { Icon } from "./icon";
import { PageContent, PageHeading, StatusPill, Surface } from "./primitives";
import { useTenantActions } from "./use-tenant-actions";
import { EmptyState } from "@/components/ui/empty-state";
import { PhoneCollapse } from "@/components/ui/phone-collapse";
import { Pager } from "@/components/ui/pager";
import { useServerPage } from "@/components/ui/use-server-page";

function Field({ term, children, wide }: { term: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "min-w-0 sm:col-span-2" : "min-w-0"}>
      <dt className="text-xs leading-[18px] text-muted">{term}</dt>
      <dd className="break-words text-sm leading-[21px]">{children}</dd>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Surface className="flex min-w-0 flex-col gap-3">
      <h2 className="text-base font-semibold leading-6">{title}</h2>
      {children}
    </Surface>
  );
}

const invoiceLabels: Record<string, string> = { paid: "Paid", unpaid: "Unpaid", overdue: "Overdue", partially_paid: "Partly paid", void: "Void" };

export function TenantDetailScreen({ tenant, plans, now }: { tenant: TenantDetail; plans: PlanOption[]; now: string }) {
  const actions = useTenantActions(plans, now);
  const [invoicePage, setInvoicePage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const invoices = useServerPage(tenant.invoices, { applicationId: tenant.id, page: invoicePage }, tenantInvoicesAction);
  const history = useServerPage(tenant.history, { applicationId: tenant.id, page: historyPage }, tenantHistoryAction);

  return (
    <PageContent>
      <Link href="/admin/tenants" className="flex w-fit items-center gap-2 text-sm font-semibold text-burnt hover:underline">
        <Icon name="arrow-left" className="size-4" />
        All businesses
      </Link>

      <PageHeading
        eyebrow={tenant.reference}
        title={tenant.name}
        description={`${tenant.businessType} · approved ${formatDay(tenant.approvedAt)}`}
        badge={<StatusPill tone={tenant.access === "active" ? "success" : "danger"}>{tenant.access === "active" ? "Active" : "Suspended"}</StatusPill>}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="form" variant="secondary" onClick={() => actions.openPlan(tenant)}>
              Change plan
            </Button>
            {tenant.access === "active" ? (
              <Button size="form" variant="danger" onClick={() => actions.openAccess("suspend", [tenant])}>
                Suspend
              </Button>
            ) : (
              <Button size="form" variant="brand" onClick={() => actions.openAccess("reactivate", [tenant])}>
                Reactivate
              </Button>
            )}
          </div>
        }
      />

      {tenant.reactivationRequestedAt && tenant.access === "suspended" ? (
        <p role="status" className="rounded-lg bg-warn-bg p-3 text-sm leading-[21px] text-warn-fg">
          The owner asked to be reactivated on {formatDay(tenant.reactivationRequestedAt)}.
        </p>
      ) : null}
      {tenant.paymentsToReview > 0 ? (
        <p role="status" className="rounded-lg bg-info-bg p-3 text-sm leading-[21px] text-info">
          {tenant.paymentsToReview} payment {tenant.paymentsToReview === 1 ? "proof is" : "proofs are"} waiting to be verified.
        </p>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-2">
        <Panel title="Business">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
            <Field term="Owner">{tenant.owner}</Field>
            <Field term="Phone">{tenant.phone}</Field>
            <Field term="Email" wide>
              <span className="break-all">{tenant.email}</span>
            </Field>
            <Field term="Address" wide>
              {tenant.address}
            </Field>
            <Field term="Website" wide>
              <span className="break-all">/{tenant.slug}</span>
              <span className="text-muted">
                {" "}
                · {tenant.access === "suspended" ? "Hidden while suspended" : tenant.websitePublished ? "Published" : "Not published"}
              </span>
            </Field>
          </dl>
          {tenant.access === "active" && tenant.websitePublished ? (
            <a href={`/${tenant.slug}`} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "secondary", size: "xs", className: "w-fit" })}>
              Open website
            </a>
          ) : null}
        </Panel>

        <Panel title="Subscription">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
            <Field term="Plan">{tenant.planName}</Field>
            <Field term="Price">{formatMoney(tenant.price)}/month</Field>
            <Field term="Billing">{billingLabels[tenant.billingStatus]}</Field>
            <Field term={tenant.billingStatus === "trialing" ? "Trial ends" : "Period ends"}>{formatDay(tenant.nextBilling)}</Field>
            {tenant.scheduledPlan ? (
              <Field term="Scheduled change" wide>
                {tenant.scheduledPlan.name} from {formatDay(tenant.scheduledPlan.at)}
              </Field>
            ) : null}
            {tenant.cancelAtPeriodEnd ? (
              <Field term="Cancellation" wide>
                The owner asked to cancel at the end of the period.
              </Field>
            ) : null}
          </dl>
          {isRenewingSoon(tenant, now) ? (
            <Button variant="secondary" size="xs" className="w-fit" disabled={actions.busy} onClick={() => actions.sendReminders([tenant])}>
              Send renewal reminder
            </Button>
          ) : null}
        </Panel>

        <PhoneCollapse title="Usage"><Panel title="Usage">
          <ul className="flex flex-col gap-3">
            {tenant.usage.map((item) => {
              const over = item.limit !== null && item.used > item.limit;
              return (
                <li key={item.label} className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>{item.label}</span>
                    <span className={over ? "font-semibold text-danger" : "font-semibold"}>
                      {item.used.toLocaleString()}
                      {item.limit !== null ? ` of ${item.limit.toLocaleString()}` : ""}
                      {over ? " · over limit" : ""}
                    </span>
                  </div>
                  {item.limit ? (
                    <div aria-hidden className="h-[5px] overflow-hidden rounded-[3px] bg-mist">
                      <div className={over ? "h-full bg-danger" : "h-full bg-burnt"} style={{ width: `${Math.min(100, (item.used / item.limit) * 100)}%` }} />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Panel></PhoneCollapse>

        <PhoneCollapse title="Invoices"><Panel title="Invoices">
          {invoices.error ? <p role="alert" className="text-sm text-danger">{invoices.error}</p> : null}
          {invoices.data.total === 0 ? (
            <EmptyState compact title="No invoices yet" description="Subscription invoices show up here once they are issued." />
          ) : (
            <ul className="flex flex-col">
              {invoices.data.rows.map((invoice) => (
                <li key={invoice.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline py-3 first:pt-0 last:border-b-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="break-all text-sm font-semibold">{invoice.number}</p>
                    <p className="text-xs text-muted">
                      {invoice.plan} · due {formatDay(invoice.dueAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm">{formatMoney(invoice.total)}</span>
                    <StatusPill tone={invoice.status === "paid" ? "success" : invoice.status === "overdue" ? "danger" : "warning"}>
                      {invoiceLabels[invoice.status] ?? invoice.status}
                    </StatusPill>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Pager page={invoices.data.page} pages={invoices.data.pages} disabled={invoices.loading} onPage={setInvoicePage} />
        </Panel></PhoneCollapse>
      </div>

      <PhoneCollapse title="Account history"><Panel title="Account history">
        {history.error ? <p role="alert" className="text-sm text-danger">{history.error}</p> : null}
        {history.data.total === 0 ? (
          <EmptyState compact title="Nothing recorded yet" description="Decisions about this account show up here." />
        ) : (
          <ul className="flex flex-col">
            {history.data.rows.map((event) => (
              <li key={event.id} className="flex flex-col gap-1 border-b border-hairline py-3 first:pt-0 last:border-b-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold">{event.action}</p>
                  <p className="text-xs text-muted">
                    {formatDay(event.at)} · {event.actor}
                  </p>
                </div>
                <p className="break-words text-xs leading-[18px] text-muted">
                  {event.before && event.after ? `${event.before} to ${event.after}. ` : ""}
                  {event.reason}
                </p>
              </li>
            ))}
          </ul>
        )}
        <Pager page={history.data.page} pages={history.data.pages} disabled={history.loading} onPage={setHistoryPage} />
      </Panel></PhoneCollapse>
      {actions.dialogs}
    </PageContent>
  );
}
