"use client";

import { useEffect, useState } from "react";
import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { PageContent, PageHeading, Surface } from "@/components/admin/primitives";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { dashboardDetailParam } from "@/lib/merchant/dashboard-detail-links";
import type { WorkspaceRole } from "@/lib/merchant/workspace-roles";
import { cn } from "@/lib/utils";
import { MerchantSidebar } from "../merchant-sidebar";
import { useDashboardDetailLink } from "../use-dashboard-detail-link";
import { InquiryDetail } from "./inquiry-detail";
import { inquiryStatuses } from "./inquiry-fixtures";
import type { Inquiry } from "./inquiry-fixtures";
import { inquiryColumns, InquiryRow } from "./inquiry-row";
import { markInquiryRead, useInquiries } from "./inquiry-state";

const filters = ["All", ...inquiryStatuses] as const;
type Filter = (typeof filters)[number];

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
  workspace,
  businessName,
  userName,
  userRole,
}: {
  workspace: string;
  businessName: string;
  userName?: string;
  userRole: WorkspaceRole;
}): JSX.Element {
  const inquiries = useInquiries(workspace);
  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");
  const { recordId, close } = useDashboardDetailLink("inquiry");
  const selected = inquiries.find((inquiry) => inquiry.id === recordId);
  const selectedId = selected?.id;

  useEffect(() => {
    if (selectedId) markInquiryRead(selectedId);
  }, [selectedId]);

  const query = search.trim().toLowerCase();
  const visible = inquiries.filter((inquiry) =>
    (filter === "All" || inquiry.status === filter) && matchesSearch(inquiry, query),
  );
  const noun = visible.length === 1 ? "inquiry" : "inquiries";

  return (
    <div className="flex min-h-dvh flex-col bg-powder text-ink lg:flex-row">
      <MerchantSidebar basePath={`/${workspace}`} businessName={businessName} userName={userName} userRole={userRole} />
      <div className="min-w-0 flex-1">
        <PageContent>
          <PageHeading title="Inquiries" description="Manage contact messages submitted through your public storefront." />

          {recordId !== null && !selected && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-hairline bg-white px-4 py-2 text-sm">
              This inquiry is unavailable.
              <Button variant="ghost" onClick={close}>Dismiss</Button>
            </div>
          )}

          <Surface className="rounded-xl border border-hairline p-0!">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
              <div role="group" aria-label="Filter inquiries by status" className="flex flex-wrap gap-1.5">
                {filters.map((option) => {
                  const count = option === "All" ? inquiries.length : inquiries.filter(({ status }) => status === option).length;
                  return (
                    <Button
                      key={option}
                      variant="outline"
                      aria-pressed={filter === option}
                      className="gap-1.5 rounded-full border-hairline px-2.5! text-xs! font-semibold text-body aria-pressed:border-burnt/30 aria-pressed:bg-brand-tint aria-pressed:text-burnt-dark sm:px-3!"
                      onClick={() => setFilter(option)}
                    >
                      {option}
                      <span className="rounded-full bg-mist px-1.5 tabular-nums">{count}</span>
                    </Button>
                  );
                })}
              </div>
              <SearchField
                value={search}
                onChange={(event) => setSearch(event.currentTarget.value)}
                placeholder="Search inquiries"
                aria-label="Search inquiries"
                className="sm:w-64"
              />
            </div>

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
                    <InquiryRow key={inquiry.id} inquiry={inquiry} onView={() => openInquiry(inquiry.id)} />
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
                    Clear filters
                  </Button>
                )}
              </div>
            )}
          </Surface>
          <InquiryDetail inquiry={selected} onClose={close} />
        </PageContent>
      </div>
    </div>
  );
}
