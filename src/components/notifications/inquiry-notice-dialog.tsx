"use client";

import { useEffect, useId, useState } from "react";
import type { JSX } from "react";
import Link from "next/link";
import { openInquiryNoticeAction } from "@/app/actions/notifications";
import { Button, buttonClasses } from "@/components/ui/button";
import { DashboardModal, DashboardModalBody, DashboardModalFooter, DashboardModalHeader } from "@/components/ui/dashboard-modal";
import { Spinner } from "@/components/ui/spinner";
import type { InquiryDetails } from "@/features/user-notifications/model";
import { MANILA_TIMEZONE } from "@/lib/date-utils";
import { dashboardDetailHref } from "@/lib/merchant/dashboard-detail-links";
import type { ActionResult } from "@/lib/result";

const received = new Intl.DateTimeFormat("en-US", { timeZone: MANILA_TIMEZONE, dateStyle: "medium", timeStyle: "short" });

/** the message behind an inquiry notice, read live */
export function InquiryNoticeDialog({ slug, inquiryId, onClose }: { slug: string; inquiryId: string; onClose: () => void }): JSX.Element {
  const titleId = useId();
  const [result, setResult] = useState<ActionResult<InquiryDetails> | null>(null);

  useEffect(() => {
    let current = true;
    openInquiryNoticeAction({ slug, audience: "team", id: inquiryId })
      .then((next) => {
        if (current) setResult(next);
      })
      .catch(() => {
        if (current) setResult({ ok: false, code: "INTERNAL", error: "The inquiry could not be loaded. Check your connection and try again." });
      });
    return () => {
      current = false;
    };
  }, [slug, inquiryId]);

  const inquiry = result?.ok ? result.value : null;

  return (
    <DashboardModal open onClose={onClose} labelledBy={titleId} closeOnBackdrop>
      <DashboardModalHeader titleId={titleId} title={inquiry?.topic ?? "Storefront inquiry"} onClose={onClose}
        description={inquiry ? `From ${inquiry.name} · ${received.format(new Date(inquiry.receivedAt))} Manila` : undefined} />
      <DashboardModalBody>
        {!result && (
          <p role="status" className="flex items-center gap-2 text-sm text-muted"><Spinner className="text-burnt" /> Loading the message…</p>
        )}
        {result && !result.ok && <p role="alert" className="text-sm text-danger-dark">{result.error}</p>}
        {inquiry && (
          <div className="space-y-4 text-sm">
            <p className="whitespace-pre-wrap wrap-anywhere leading-6">{inquiry.message}</p>
            <dl className="grid gap-3 border-t border-hairline pt-4 sm:grid-cols-2">
              <div><dt className="text-xs text-muted">Email</dt><dd className="wrap-anywhere font-semibold">{inquiry.email}</dd></div>
              <div><dt className="text-xs text-muted">Phone</dt><dd className="wrap-anywhere font-semibold">{inquiry.phone || "Not given"}</dd></div>
            </dl>
          </div>
        )}
      </DashboardModalBody>
      <DashboardModalFooter>
        <Button variant="secondary" size="form" onClick={onClose}>Close</Button>
        {inquiry && (
          <Link
            href={dashboardDetailHref(`/${slug}/dashboard`, "inquiry", inquiryId)}
            prefetch={false}
            onClick={onClose}
            className={buttonClasses({ variant: "secondary", size: "form" })}
          >
            Open in inbox
          </Link>
        )}
        {inquiry && (
          <a href={`mailto:${encodeURIComponent(inquiry.email)}?subject=${encodeURIComponent(`Re: ${inquiry.topic}`)}`}
            className={buttonClasses({ variant: "brand", size: "form" })}>
            Reply by email
          </a>
        )}
      </DashboardModalFooter>
    </DashboardModal>
  );
}
