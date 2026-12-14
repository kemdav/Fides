"use client";

import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition } from "react";
import { reviewVerificationDocumentAction, verificationDocumentLinkAction } from "@/app/actions/business-verification";
import { Button, inputClasses, Modal } from "@/components/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchField } from "@/components/ui/search-field";
import { STATUS_LABELS, type ReviewItem, type ReviewStatus } from "@/features/business-verification/model";
import { PageContent, PageHeading, StatusPill, Surface, type PillTone } from "./primitives";
import { Select } from "./select";

const TONES: Record<ReviewItem["status"], PillTone> = { pending: "warning", approved: "success", rejected: "danger" };
const STATUS_FILTERS: { value: "all" | ReviewStatus; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

export function BusinessDocumentsScreen({ items }: { items: ReviewItem[] }) {
  const router = useRouter();
  const searchId = useId();
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [rejecting, setRejecting] = useState<ReviewItem | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ReviewStatus>("all");

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.tenantName.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.groupTitle.toLowerCase().includes(q) ||
        item.fileName.toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter]);

  function decide(item: ReviewItem, decision: "approve" | "reject", text?: string) {
    startTransition(async () => {
      const result = await reviewVerificationDocumentAction({ id: item.id, decision, reason: text }).catch(() => null);
      if (!result) {
        const message = "The request did not finish. Check your connection, then reload to see whether it went through.";
        if (decision === "reject") setReasonError(message);
        else setNotice({ ok: false, text: message });
        return;
      }
      if (!result.ok) {
        if (decision === "reject") setReasonError(result.fieldErrors?.reason ?? result.error);
        else setNotice({ ok: false, text: result.error });
        return;
      }
      setRejecting(null);
      setNotice({ ok: true, text: result.message ?? "Decision saved." });
      router.refresh();
    });
  }

  function open(item: ReviewItem) {
    startTransition(async () => {
      const result = await verificationDocumentLinkAction({ id: item.id }).catch(() => null);
      if (result?.ok) window.open(result.value.url, "_blank", "noopener,noreferrer");
      else setNotice({ ok: false, text: result?.error ?? "The document could not be opened. Check your connection and try again." });
    });
  }

  function startReject(item: ReviewItem) {
    setReason("");
    setReasonError(null);
    setRejecting(item);
  }

  return (
    <PageContent>
      <PageHeading title="Business documents" description="Review compliance documents merchants upload after onboarding. Approving a full group unlocks its capability." />
      <div aria-live="polite">
        {notice ? (
          <p
            role={notice.ok ? "status" : "alert"}
            className={notice.ok ? "rounded-xl bg-wash px-4 py-3 text-sm font-medium text-success-deep" : "rounded-xl bg-danger-bg px-4 py-3 text-sm font-medium text-danger-dark"}
          >
            {notice.text}
          </p>
        ) : null}
      </div>

      {items.length === 0 ? (
        <Surface>
          <EmptyState title="No documents yet" description="Documents appear here when merchants submit them from Business verification." />
        </Surface>
      ) : (
        <>
          <Surface className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-[240px] flex-1 flex-col gap-1.5">
              <label htmlFor={searchId} className="sr-only">
                Search business documents
              </label>
              <SearchField
                id={searchId}
                value={search}
                maxLength={80}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search business, document or file"
                className="sm:w-full sm:max-w-sm"
              />
            </div>
            <Select
              label="Filter by status"
              labelClassName="sr-only"
              value={statusFilter}
              onChange={setStatusFilter}
              options={STATUS_FILTERS}
              className="w-full sm:w-44"
            />
          </Surface>

          {filteredItems.length === 0 ? (
            <Surface>
              <EmptyState title="No matching documents" description="Try another search term or clear the status filter." />
            </Surface>
          ) : (
            <ul className="flex flex-col gap-3">
              {filteredItems.map((item) => (
            <li key={item.id}>
              <Surface className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold">{item.title}</p>
                    <StatusPill tone={TONES[item.status]}>{STATUS_LABELS[item.status]}</StatusPill>
                  </div>
                  <p className="text-xs text-muted">
                    {item.tenantName} · {item.groupTitle}
                  </p>
                  <p className="break-all text-xs text-subtle">{item.fileName}</p>
                  {item.rejectionReason ? <p className="text-xs text-danger-text">Reason: {item.rejectionReason}</p> : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" disabled={pending} onClick={() => open(item)}>
                    View
                  </Button>
                  {item.status !== "approved" ? (
                    <Button variant="brand" size="sm" disabled={pending} onClick={() => decide(item, "approve")}>
                      Approve
                    </Button>
                  ) : null}
                  {item.status !== "rejected" ? (
                    <Button variant="secondary" size="sm" disabled={pending} onClick={() => startReject(item)}>
                      Reject
                    </Button>
                  ) : null}
                </div>
              </Surface>
            </li>
          ))}
            </ul>
          )}
        </>
      )}

      <Modal
        open={rejecting !== null}
        onClose={() => (pending ? undefined : setRejecting(null))}
        unstyled
        labelledBy="reject-title"
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl bg-white p-6 shadow-2xl"
      >
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!reason.trim()) return setReasonError("Enter a reason so the merchant knows what to fix.");
            if (rejecting) decide(rejecting, "reject", reason);
          }}
        >
          <h2 id="reject-title" className="font-display text-2xl">
            Reject {rejecting?.title}
          </h2>
          <div className="flex flex-col gap-2">
            <label htmlFor="reject-reason" className="text-sm font-semibold">
              Reason <span className="text-danger-text">*</span>
            </label>
            <textarea
              id="reject-reason"
              rows={4}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              aria-invalid={!!reasonError}
              aria-describedby={reasonError ? "reject-reason-error" : undefined}
              className={inputClasses(!!reasonError, true)}
            />
            {reasonError ? (
              <p id="reject-reason-error" role="alert" className="text-xs text-danger-text">
                {reasonError}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="secondary" size="form" disabled={pending} onClick={() => setRejecting(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" size="form" disabled={pending}>
              {pending ? "Rejecting…" : "Reject document"}
            </Button>
          </div>
        </form>
      </Modal>
    </PageContent>
  );
}
