"use client";

import { useEffect, useState } from "react";
import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { MetricCard } from "@/components/admin/metric-card";
import { PageContent, PageHeading, Surface } from "@/components/admin/primitives";
import { Button } from "@/components/ui/button";
import { MetricGrid } from "@/components/ui/metric-grid";
import { SearchField } from "@/components/ui/search-field";
import { dashboardDetailParam } from "@/lib/merchant/dashboard-detail-links";
import type { WorkspaceRole } from "@/lib/merchant/workspace-roles";
import { cn } from "@/lib/utils";
import { MerchantSidebar } from "../merchant-sidebar";
import { StatusFilterToolbar } from "../status-filter-toolbar";
import { useDashboardDetailLink } from "../use-dashboard-detail-link";
import { InquiryDetail } from "./inquiry-detail";
import { inquiryStatuses } from "./inquiry-fixtures";
import type { Inquiry } from "./inquiry-fixtures";
import { inquiryColumns, InquiryRow } from "./inquiry-row";
import {
  clearInquiryError,
  hydrateWorkspaceInquiries,
  markInquiryRead,
  saveInquiryNote,
  toggleInquiryResolution,
  useInquiries,
  useInquiryError,
} from "./inquiry-state";

const filters = ["All", ...inquiryStatuses] as const;
type Filter = (typeof filters)[number];
const summaryCards = [
  { status: "All", label: "Total Inquiries", caption: "All storefront messages", icon: "letter" },
  { status: "Unread", label: "Unread Inquiries", caption: "Waiting to be opened", icon: "bell" },
  { status: "Read", label: "Read Inquiries", caption: "Opened and still unresolved", icon: "eye" },
  { status: "Resolved", label: "Resolved Inquiries", caption: "Marked as resolved", icon: "check-circle" },
] as const;

function matchesSearch(inquiry: Inquiry, query: string): boolean {
  if (!query) return true;
  const textMatch = [inquiry.sender, inquiry.email, inquiry.phone, inquiry.subject, inquiry.message]
    .some((text) => text?.toLowerCase().includes(query));
  const digits = query.replace(/\D/g, "");
  return textMatch || (
    digits.length > 0 && /^[+\d ()-]+$/.test(query) &&
    inquiry.phone?.replace(/\D/g, "").includes(digits) === true
  );
}

function openInquiry(id: string): void {
  const url = new URL(window.location.href);
  url.searchParams.set(dashboardDetailParam("inquiry"), id);
  window.history.replaceState(null, "", url);
}

export function InquiriesView({
  tenantId,
  workspace,
  businessName,
  userName,
  userRole,
  initialInquiries,
  initialError,
}: {
  tenantId: string;
  workspace: string;
  businessName: string;
  userName?: string;
  userRole: WorkspaceRole;
  initialInquiries: readonly Inquiry[];
  initialError?: string;
}): JSX.Element {
  useEffect(() => {
    hydrateWorkspaceInquiries(workspace, tenantId, initialInquiries);
  }, [workspace, tenantId, initialInquiries]);

  const inquiries = useInquiries(workspace, initialInquiries);
  const storeError = useInquiryError(workspace);
  const errorMessage = storeError ?? initialError ?? null;
  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");
  const { recordId, close } = useDashboardDetailLink("inquiry");
  const selected = inquiries.find((inquiry) => inquiry.id === recordId);
  const selectedId = selected?.id;
  const selectedStatus = selected?.status;

  useEffect(() => {
    if (selectedId && selectedStatus === "Unread") {
      void markInquiryRead(workspace, tenantId, selectedId);
    }
  }, [workspace, tenantId, selectedId, selectedStatus]);

  const query = search.trim().toLowerCase();
  const visible = inquiries.filter((inquiry) =>
    (filter === "All" || inquiry.status === filter) && matchesSearch(inquiry, query),
  );
  const noun = visible.length === 1 ? "inquiry" : "inquiries";
  const counts: Record<Filter, number> = { All: inquiries.length, Unread: 0, Read: 0, Resolved: 0 };
  for (const { status } of inquiries) counts[status] += 1;
  const filterOptions = filters.map((option) => ({ value: option, label: option, count: counts[option] }));

  return (
    <div className="flex min-h-dvh flex-col bg-powder text-ink lg:flex-row">
      <MerchantSidebar basePath={`/${workspace}`} businessName={businessName} userName={userName} userRole={userRole} />
      <div className="min-w-0 flex-1">
        <PageContent>
          <PageHeading title="Inquiries" description="Manage contact messages submitted through your public storefront." />

          <MetricGrid aria-label="Inquiry summary" className="*:border *:border-hairline *:tabular-nums [&>:first-child]:border-transparent">
            {summaryCards.map(({ status, label, caption, icon }) => (
              <MetricCard
                key={status}
                featured={status === "All"}
                icon={icon}
                label={label}
                value={counts[status]}
                caption={caption}
                progress={counts.All ? counts[status] / counts.All * 100 : 0}
              />
            ))}
          </MetricGrid>

          {errorMessage && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-danger/20 bg-danger-bg px-4 py-2.5 text-sm text-danger-dark">
              <span>{errorMessage}</span>
              {storeError && (
                <Button variant="ghost" onClick={() => clearInquiryError(workspace)}>Dismiss</Button>
              )}
            </div>
          )}

          {recordId !== null && !selected && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-hairline bg-white px-4 py-2 text-sm">
              This inquiry is unavailable.
              <Button variant="ghost" onClick={close}>Dismiss</Button>
            </div>
          )}

          <Surface className="border border-hairline p-0!">
            <StatusFilterToolbar label="Filter inquiries by status" options={filterOptions} value={filter} onChange={setFilter}>
              <SearchField
                value={search}
                onChange={(event) => setSearch(event.currentTarget.value)}
                placeholder="Search inquiries"
                aria-label="Search inquiries"
              />
            </StatusFilterToolbar>

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-hairline px-4 py-2.5 text-xs text-muted sm:px-6">
              <span role="status" className="font-semibold">{visible.length} {noun}</span>
              <span>Asia/Manila (UTC+8)</span>
            </div>

            {visible.length > 0 ? (
              <>
                <div aria-hidden="true" className={cn(
                  "hidden gap-x-3 border-y border-hairline bg-mist/50 px-6 py-3 text-xs font-semibold text-muted xl:grid",
                  inquiryColumns,
                )}>
                  <span className="pl-4">Sender</span>
                  <span>Message</span>
                  <span>Received</span>
                  <span>Status</span>
                  <span className="text-right">Actions</span>
                </div>
                <ul aria-label="Storefront inquiries" className="divide-y divide-hairline border-t border-hairline xl:border-t-0">
                  {visible.map((inquiry) => (
                    <InquiryRow
                      key={inquiry.id}
                      inquiry={inquiry}
                      onView={() => openInquiry(inquiry.id)}
                      onToggleResolution={() => void toggleInquiryResolution(workspace, tenantId, inquiry)}
                    />
                  ))}
                </ul>
              </>
            ) : (
              <div className="flex flex-col items-center gap-2 border-t border-hairline px-4 py-12 text-center">
                <span className="grid size-10 place-items-center rounded-full bg-brand-tint text-burnt-dark">
                  <Icon name="letter" className="size-5" />
                </span>
                <p className="font-semibold">
                  {query ? "No matching inquiries" : filter === "All" ? "No inquiries yet" : `No ${filter.toLowerCase()} inquiries`}
                </p>
                {query && <p className="text-sm text-muted">Try a different name, contact, or keyword.</p>}
                {(filter !== "All" || search) && (
                  <Button variant="ghost" className="mt-1 text-burnt-dark" onClick={() => { setFilter("All"); setSearch(""); }}>
                    Clear Filters
                  </Button>
                )}
              </div>
            )}
          </Surface>
          <InquiryDetail
            inquiry={selected}
            onClose={close}
            onToggleResolution={(inquiry) => void toggleInquiryResolution(workspace, tenantId, inquiry)}
            onSaveNote={(id, note) => saveInquiryNote(workspace, tenantId, id, note)}
          />
        </PageContent>
      </div>
    </div>
  );
}
