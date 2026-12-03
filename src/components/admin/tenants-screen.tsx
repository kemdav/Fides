"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { tenantExportAction, tenantPageAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { SearchField } from "@/components/ui/search-field";
import { BULK_MAX } from "@/features/admin/schema";
import {
  billingLabels,
  EXPORT_LIMIT,
  formatDay,
  formatMoney,
  isRenewingSoon,
  sortOptions,
  tenantsCsv,
  type TenantItem,
  type TenantPage,
  type TenantSort,
  type TenantStatusFilter,
} from "@/features/tenants/model";
import { downloadCsv } from "@/lib/csv";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";
import { MetricCard } from "./metric-card";
import { PageContent, PageHeading, StatusPill, Surface } from "./primitives";
import { RowActionMenu, type RowActionMenuItem } from "./row-action-menu";
import { Select } from "./select";
import { useServerPage } from "@/components/ui/use-server-page";
import { useTenantActions } from "./use-tenant-actions";
import { EmptyState } from "@/components/ui/empty-state";
import { MetricGrid } from "@/components/ui/metric-grid";
import { Pager } from "@/components/ui/pager";
import { Spinner } from "@/components/ui/spinner";

const statusOptions: { value: TenantStatusFilter; label: string }[] = [
  { value: "all", label: "All businesses" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
  { value: "renewing", label: "Renewing within 7 days" },
];

const rowGrid =
  "md:grid-cols-[18px_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.9fr)_90px_88px] xl:grid-cols-[18px_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,0.9fr)_90px_88px]";

function AccessBadge({ tenant }: { tenant: TenantItem }) {
  return (
    <StatusPill tone={tenant.access === "active" ? "success" : "danger"} className="rounded-full px-2.5 py-0.5 text-xs leading-4 text-body">
      {tenant.access === "active" ? "Active" : "Suspended"}
    </StatusPill>
  );
}

function PlanSummary({ tenant }: { tenant: TenantItem }) {
  return (
    <>
      <span className="block truncate">
        {tenant.planName} · {formatMoney(tenant.price)}/mo
      </span>
      {tenant.scheduledPlan ? (
        <span className="block truncate text-xs text-muted">
          {tenant.scheduledPlan.name} from {formatDay(tenant.scheduledPlan.at)}
        </span>
      ) : null}
    </>
  );
}

function RowMenu({ tenant, now, actions }: { tenant: TenantItem; now: string; actions: ReturnType<typeof useTenantActions> }) {
  const router = useRouter();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const items: RowActionMenuItem[] = [
    { label: "View details", onClick: () => router.push(`/admin/tenants/${tenant.id}`) },
    { label: "Change plan", onClick: () => actions.openPlan(tenant) },
    { label: "Send reminder", onClick: () => actions.sendReminders([tenant]), disabled: !isRenewingSoon(tenant, now) },
    tenant.access === "active"
      ? { label: "Suspend", tone: "danger", dividerBefore: true, onClick: () => actions.openAccess("suspend", [tenant]) }
      : { label: "Reactivate", tone: "success", dividerBefore: true, onClick: () => actions.openAccess("reactivate", [tenant]) },
  ];
  return (
    <>
      <button
        type="button"
        aria-label={`Actions for ${tenant.name}`}
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        onClick={(event) => {
          const button = event.currentTarget;
          setAnchor((current) => (current ? null : button));
        }}
        className="flex size-11 items-center justify-center rounded-lg text-glyph transition-colors hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40"
      >
        <Icon name="more" weight="fill" className="size-6" />
      </button>
      <RowActionMenu label={`Actions for ${tenant.name}`} isOpen={anchor !== null} onClose={() => setAnchor(null)} anchorEl={anchor} items={items} />
    </>
  );
}

export function TenantsScreen({ initial, initialFilter = "all" }: { initial: TenantPage; initialFilter?: TenantStatusFilter }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<TenantStatusFilter>(initialFilter);
  const [plan, setPlan] = useState("all");
  const [sort, setSort] = useState<TenantSort>("newest");
  const [page, setPage] = useState(1);
  // whole rows are kept, because a selection survives turning the page
  const [picked, setPicked] = useState<TenantItem[]>([]);
  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);
  const searchId = useId();
  const { data, loading, error } = useServerPage(initial, { query, status, plan, sort, page }, tenantPageAction);
  const { rows, plans, now, counts } = data;
  const actions = useTenantActions(plans, now);

  const selected = new Set(picked.map((tenant) => tenant.id));
  const chosen = picked.map((tenant) => rows.find((row) => row.id === tenant.id) ?? tenant);
  const allOnPage = rows.length > 0 && rows.every((tenant) => selected.has(tenant.id));

  const due = chosen.filter((tenant) => isRenewingSoon(tenant, now));
  const active = chosen.filter((tenant) => tenant.access === "active");
  const suspended = chosen.filter((tenant) => tenant.access === "suspended");
  const tooMany = chosen.length > BULK_MAX;
  const clear = () => setPicked([]);

  // a selection never includes rows the filters have hidden, so changing them clears it
  function changeFilter(apply: () => void) {
    apply();
    setPage(1);
    clear();
    setExportNote(null);
  }

  function toggleRow(tenant: TenantItem, checked: boolean) {
    setPicked((current) => (checked ? [...current, tenant] : current.filter((item) => item.id !== tenant.id)));
  }

  function togglePage(checked: boolean) {
    setPicked((current) => {
      const others = current.filter((item) => !rows.some((row) => row.id === item.id));
      return checked ? [...others, ...rows] : others;
    });
  }

  function toggleCard(next: TenantStatusFilter) {
    changeFilter(() => setStatus((current) => (current === next ? "all" : next)));
  }

  async function exportTenants() {
    setExportNote(null);
    if (chosen.length) {
      downloadCsv("fides-tenants.csv", tenantsCsv(chosen));
      return;
    }
    setExporting(true);
    const result = await tenantExportAction({ query, status, plan, sort }).catch(() => null);
    setExporting(false);
    if (!result?.ok) {
      setExportNote(result?.error ?? "The export did not finish. Please try again.");
      return;
    }
    const { tenants, total } = result.value;
    downloadCsv("fides-tenants.csv", tenantsCsv(tenants));
    if (total > tenants.length) setExportNote(`Only the newest ${EXPORT_LIMIT.toLocaleString()} of ${total.toLocaleString()} were exported.`);
  }

  return (
    <PageContent>
      <PageHeading
        eyebrow="ACCOUNTS & BILLING"
        title="Tenants & subscriptions"
        description="Manage account access, plans and upcoming renewals."
        actions={
          <Button size="form" variant="secondary" onClick={() => void exportTenants()} disabled={exporting || data.total === 0}>
            {exporting ? "Exporting…" : chosen.length ? `Export ${chosen.length} selected` : "Export businesses"}
          </Button>
        }
      />

      <MetricGrid columns={3}>
        <MetricCard
          featured
          label="Active accounts"
          value={counts.active}
          caption="Verified and available"
          icon="users"
          pressed={status === "active"}
          onClick={() => toggleCard("active")}
        />
        <MetricCard
          label="Renewing within 7 days"
          value={counts.renewing}
          caption="Trial or billing period ending"
          icon="card"
          pressed={status === "renewing"}
          onClick={() => toggleCard("renewing")}
        />
        <MetricCard
          label="Suspended accounts"
          value={counts.suspended}
          caption="Account access is restricted"
          icon="lock"
          pressed={status === "suspended"}
          onClick={() => toggleCard("suspended")}
        />
      </MetricGrid>

      <Surface className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Icon name="users" className="size-[18px] text-glyph" />
            <h2 className="text-base font-semibold leading-[23px] text-body">All businesses</h2>
            <span className="rounded-full bg-wash px-2.5 py-1 text-xs font-semibold leading-4 text-body">
              {data.total.toLocaleString()} {data.total === 1 ? "business" : "businesses"}
            </span>
          </div>
          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <label htmlFor={searchId} className="sr-only">
              Search businesses
            </label>
            <SearchField
              id={searchId}
              value={query}
              onChange={(event) => changeFilter(() => setQuery(event.target.value))}
              placeholder="Name, owner, email or ID"
              className="sm:w-[280px]"
            />
            <Select
              label="Filter by status"
              labelClassName="sr-only"
              value={status}
              onChange={(value) => changeFilter(() => setStatus(value))}
              options={statusOptions}
              className="w-full sm:w-[210px]"
            />
            <Select
              label="Filter by plan"
              labelClassName="sr-only"
              value={plan}
              onChange={(value) => changeFilter(() => setPlan(value))}
              options={[{ value: "all", label: "All plans" }, ...plans.map((entry) => ({ value: entry.code, label: entry.name }))]}
              className="w-full sm:w-[160px]"
            />
            <Select label="Sort businesses" labelClassName="sr-only" value={sort} onChange={(value) => changeFilter(() => setSort(value))} options={sortOptions} className="w-full sm:w-[190px]" />
          </div>
        </div>

        {error || exportNote ? (
          <p role="alert" className="rounded-lg bg-danger-bg p-3 text-sm text-danger-dark">
            {error ?? exportNote}
          </p>
        ) : null}

        {chosen.length > 0 ? (
          <div role="region" aria-label="Bulk actions" className="flex flex-col gap-3 rounded-lg bg-selected px-4 py-3 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-4">
            <p aria-live="polite" className="text-sm font-semibold leading-5">
              {chosen.length} selected
              {tooMany ? <span className="block text-xs font-normal text-danger">Select {BULK_MAX} or fewer for bulk actions.</span> : null}
            </p>
            <div className="grid gap-2 sm:grid-cols-3 lg:flex lg:flex-wrap">
              <Button variant="secondary" size="xs" disabled={!due.length || tooMany || actions.busy} onClick={() => actions.sendReminders(due, clear)}>
                Send reminder ({due.length})
              </Button>
              <Button variant="secondary" size="xs" disabled={!active.length || tooMany} onClick={() => actions.openAccess("suspend", active, clear)}>
                Suspend ({active.length})
              </Button>
              <Button variant="secondary" size="xs" disabled={!suspended.length || tooMany} onClick={() => actions.openAccess("reactivate", suspended, clear)}>
                Reactivate ({suspended.length})
              </Button>
            </div>
            <Button variant="ghost" size="xs" onClick={clear} className="lg:ml-auto">
              Clear selection
            </Button>
          </div>
        ) : null}

        <div className={cn("hidden border-b border-hairline px-1 text-xs leading-4 text-subtle md:grid md:items-center md:gap-4", rowGrid)}>
          <span className="py-3">
            <Checkbox checked={allOnPage} onChange={togglePage} label={<span className="sr-only">Select all on this page</span>} className="gap-0" />
          </span>
          <span className="py-3">Business</span>
          <span className="hidden py-3 xl:block">Account owner</span>
          <span className="py-3">Subscription</span>
          <span className="py-3">Next billing</span>
          <span className="py-3">Status</span>
          <span className="py-3 text-right">Action</span>
        </div>

        {rows.length > 0 ? (
          <div className="border-b border-hairline pb-3 md:hidden">
            <Checkbox checked={allOnPage} onChange={togglePage} label={<span className="text-sm font-semibold">Select all on this page</span>} />
          </div>
        ) : null}

        {rows.length === 0 ? (
          <div role="status">
            <EmptyState
              compact
              title={counts.all === 0 ? "No businesses yet" : "No matches"}
              description={counts.all === 0 ? "Approve one under Verification." : "No businesses match your filters."}
            />
          </div>
        ) : (
          <ul aria-busy={loading} className={cn("flex flex-col", loading && "opacity-60")}>
            {rows.map((tenant) => (
              <li key={tenant.id} className="border-b border-hairline last:border-b-0 md:border-b-0 md:border-t md:first:border-t-0">
                <div className={cn("hidden px-1 text-sm leading-5 text-body md:grid md:min-h-[60px] md:items-center md:gap-4", rowGrid)}>
                  <Checkbox
                    checked={selected.has(tenant.id)}
                    onChange={(checked) => toggleRow(tenant, checked)}
                    label={<span className="sr-only">Select {tenant.name}</span>}
                    className="gap-0"
                  />
                  <span className="min-w-0">
                    <Link href={`/admin/tenants/${tenant.id}`} className="block truncate font-semibold hover:text-burnt hover:underline">
                      {tenant.name}
                    </Link>
                    <span className="block truncate text-xs text-muted">{billingLabels[tenant.billingStatus]}</span>
                  </span>
                  <span className="hidden truncate xl:block">{tenant.owner}</span>
                  <span className="min-w-0">
                    <PlanSummary tenant={tenant} />
                  </span>
                  <span>{formatDay(tenant.nextBilling)}</span>
                  <span>
                    <AccessBadge tenant={tenant} />
                  </span>
                  <span className="flex justify-end">
                    <RowMenu tenant={tenant} now={now} actions={actions} />
                  </span>
                </div>

                <div className="flex flex-col gap-3 py-4 md:hidden">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <Checkbox
                        checked={selected.has(tenant.id)}
                        onChange={(checked) => toggleRow(tenant, checked)}
                        label={<span className="sr-only">Select {tenant.name}</span>}
                        className="mt-0.5 gap-0"
                      />
                      <div className="min-w-0">
                        <Link href={`/admin/tenants/${tenant.id}`} className="flex min-h-11 items-center break-words text-sm font-semibold leading-5 hover:text-burnt">
                          {tenant.name}
                        </Link>
                        <p className="break-all text-xs leading-[18px] text-muted">{tenant.reference}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <AccessBadge tenant={tenant} />
                      <RowMenu tenant={tenant} now={now} actions={actions} />
                    </div>
                  </div>
                  <dl className="grid grid-cols-1 gap-y-2 text-sm leading-5">
                    <div className="min-w-0">
                      <dt className="text-xs leading-[18px] text-subtle">Account owner</dt>
                      <dd className="break-words">{tenant.owner}</dd>
                    </div>
                    <div>
                      <dt className="text-xs leading-[18px] text-subtle">Next billing</dt>
                      <dd>{formatDay(tenant.nextBilling)}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs leading-[18px] text-subtle">Subscription</dt>
                      <dd>
                        <PlanSummary tenant={tenant} />
                      </dd>
                    </div>
                  </dl>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-xs leading-4 text-subtle">
            Showing {rows.length} of {data.total.toLocaleString()} · PHP · Monthly billing
            {loading ? (
              <span role="status" className="flex items-center">
                <Spinner className="size-4 text-burnt" />
                <span className="sr-only">Loading…</span>
              </span>
            ) : null}
          </p>
          <Pager page={data.page} pages={data.pages} disabled={loading} onPage={setPage} />
        </div>
      </Surface>
      {actions.dialogs}
    </PageContent>
  );
}
