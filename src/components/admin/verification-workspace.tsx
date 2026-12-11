"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  approveApplicationAction,
  rejectApplicationAction,
  requestChangesAction,
  resendApprovalEmailAction,
  resendChangesLinkAction,
  type DecisionValue,
} from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import {
  daysWaiting,
  formatReviewDate,
  formatWaiting,
  isOverdue,
  missingRequired,
  REVIEW_CHECKS,
  REVIEW_TARGET_DAYS,
  statusLabels,
  tabOf,
  type ReviewItem,
  type ReviewWorkspaceData,
} from "@/features/verification/model";
import type { SubmissionDocument } from "@/lib/applications/admin-types";
import type { ActionResult } from "@/lib/result";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";
import { MetricCard } from "./metric-card";
import { PageContent, PageHeading, StatusPill, Surface } from "./primitives";
import { ReviewQueue, statusTones, useReviewQueue } from "./review-queue";
import { Modal } from "@/components/ui/modal";
import { adminDialog, ApproveDialog, DocumentDialog, RejectDialog, RequestChangesDialog, ResultDialog } from "./verification-dialogs";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { MetricGrid } from "@/components/ui/metric-grid";

type DialogState =
  | { type: "approve"; item: ReviewItem }
  | { type: "reject"; item: ReviewItem }
  | { type: "request"; item: ReviewItem }
  | { type: "document"; item: ReviewItem; documentId: string; label: string }
  | { type: "result"; title: string; message: string };

export function VerificationWorkspace({ data }: { data: ReviewWorkspaceData }) {
  const router = useRouter();
  const queue = useReviewQueue(data.initial);
  const { items } = queue;
  const { now } = queue.data;
  const tab = queue.query.tab;
  const [selectedId, setSelectedId] = useState<string | null>(data.selected?.id ?? null);
  // the chosen submission stays open when it is not on the page being looked at
  const [pinned, setPinned] = useState<ReviewItem | null>(data.selected);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const kept = pinned && pinned.id === selectedId && tabOf(pinned.status) === tab ? pinned : null;
  const selected = items.find((item) => item.id === selectedId) ?? kept ?? items[0] ?? null;

  function clearSelection() {
    setSelectedId(null);
    setPinned(null);
  }

  function select(id: string) {
    setSelectedId(id);
    setPinned(items.find((item) => item.id === id) ?? null);
    setError(null);
    if (window.matchMedia("(max-width: 1279px)").matches) {
      requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }

  function open(next: DialogState) {
    setError(null);
    setDialog(next);
  }

  function close() {
    if (!busy) setDialog(null);
  }

  async function run(title: string, action: () => Promise<ActionResult<DecisionValue>>) {
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (!result.ok) {
        setError(result.error);
        // someone else may have decided it: show the current state behind the message
        if (result.code === "CONFLICT" || result.code === "NOT_FOUND") {
          setPinned(null);
          router.refresh();
        }
        return;
      }
      clearSelection();
      setDialog({ type: "result", title, message: [result.message, result.value.warning].filter(Boolean).join(" ") });
      router.refresh();
    } catch {
      setError("The request did not finish. Check your connection, then reload to see whether it went through.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageContent>
      <PageHeading
        eyebrow="TRUST & SAFETY"
        title="Merchant verification"
        description="Review evidence, complete checks, and make a clear decision."
      />

      {data.mailConfigured ? null : (
        <p role="status" className="rounded-lg bg-warn-bg p-3 text-sm leading-[21px] text-warn-fg">
          Email is not set up on this server, so applicants will not be told about decisions.
        </p>
      )}

      <MetricGrid columns={3}>
        <MetricCard featured label="Pending submissions" value={data.stats.pending} caption="Ready for review" icon="verified" />
        <MetricCard
          label="Past review target"
          value={data.stats.overdue}
          caption={`Waiting longer than ${REVIEW_TARGET_DAYS} days`}
          icon="clock"
        />
        <MetricCard label="Reviewed today" value={data.stats.reviewedToday} caption="Approved or rejected" icon="verified" />
      </MetricGrid>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-2">
        <ReviewQueue
          title="Review queue"
          queue={queue}
          selectedId={selected?.id}
          onSelect={select}
          onTabChange={() => {
            clearSelection();
            setError(null);
          }}
        />

        <div ref={panelRef} className="min-w-0 scroll-mt-20">
          {selected ? (
            <EvidencePanel
              key={selected.id}
              item={selected}
              now={now}
              busy={busy}
              error={dialog ? null : error}
              onOpenDocument={(documentId, label) => open({ type: "document", item: selected, documentId, label })}
              onApprove={() => open({ type: "approve", item: selected })}
              onReject={() => open({ type: "reject", item: selected })}
              onRequest={() => open({ type: "request", item: selected })}
              onResendLink={() => void run("Link sent", () => resendChangesLinkAction({ applicationId: selected.id }))}
              onResend={() => void run("Email sent", () => resendApprovalEmailAction({ applicationId: selected.id }))}
              onFinishErase={() =>
                void run("Rejection finished", () =>
                  rejectApplicationAction({ applicationId: selected.id, reason: selected.reason ?? "Rejected by the platform administrator." })
                )
              }
            />
          ) : (
            <Surface>
              <EmptyState
                title={tab === "pending" ? "You are all caught up" : "Nothing here yet"}
                description={tab === "pending" ? "There are no submissions waiting for review." : "Decisions will appear in this list."}
              />
            </Surface>
          )}
        </div>
      </div>

      <Modal {...adminDialog} open={dialog !== null} onClose={close} size={dialog?.type === "document" ? "wide" : "form"}>
        {dialog?.type === "approve" && (
          <ApproveDialog
            business={dialog.item.business}
            busy={busy}
            error={error}
            onCancel={close}
            onConfirm={() => void run("Business approved", () => approveApplicationAction({ applicationId: dialog.item.id }))}
          />
        )}
        {dialog?.type === "reject" && (
          <RejectDialog
            business={dialog.item.business}
            busy={busy}
            error={error}
            onCancel={close}
            onConfirm={(reason) =>
              void run("Submission rejected", () => rejectApplicationAction({ applicationId: dialog.item.id, reason }))
            }
          />
        )}
        {dialog?.type === "request" && (
          <RequestChangesDialog
            business={dialog.item.business}
            documents={dialog.item.documents.map((document) => ({
              key: document.key,
              label: document.label,
              missing: document.required && document.status === "missing",
            }))}
            busy={busy}
            error={error}
            onClose={close}
            onSend={(documents, businessFields, note, otherDocument) =>
              void run("Update request sent", () => requestChangesAction({ applicationId: dialog.item.id, documents, businessFields, note, otherDocument }))
            }
          />
        )}
        {dialog?.type === "document" && (
          <DocumentDialog documentId={dialog.documentId} label={dialog.label} business={dialog.item.business} onClose={close} />
        )}
        {dialog?.type === "result" && <ResultDialog title={dialog.title} message={dialog.message} onDone={close} />}
      </Modal>
    </PageContent>
  );
}

function Detail({ term, children, wide }: { term: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-[3px]", wide && "sm:col-span-2")}>
      <dt className="text-xs leading-[18px] text-muted">{term}</dt>
      <dd className="break-words text-sm leading-[21px]">{children}</dd>
    </div>
  );
}

function DocumentCard({ document, onOpen }: { document: SubmissionDocument; onOpen: (documentId: string, label: string) => void }) {
  const { id } = document;
  const available = document.status === "uploaded" && id !== null;
  const body = (
    <>
      <span className="flex items-start gap-[10px] text-xs font-semibold leading-[18px]">
        <Icon name={available ? "file" : "alert"} className="size-5 shrink-0" />
        <span className="min-w-0 break-words">{document.label}</span>
      </span>
      <span className="text-xs leading-[18px] text-muted">
        {available ? `${document.meta} · View` : document.required ? "Required · Not uploaded" : "Not uploaded"}
      </span>
    </>
  );
  const shape = "flex w-[261px] max-w-full flex-col items-start gap-1.5 rounded-[14px] border p-3 text-left";

  return available ? (
    <button
      type="button"
      onClick={() => onOpen(id, document.label)}
      className={cn(shape, "border-line bg-white shadow-card-sm transition-colors hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40")}
    >
      {body}
    </button>
  ) : (
    <div className={cn(shape, "border-dashed", document.required ? "border-danger bg-danger-bg" : "border-line bg-mist")}>{body}</div>
  );
}

function EvidencePanel({
  item,
  now,
  busy,
  error,
  onOpenDocument,
  onApprove,
  onReject,
  onRequest,
  onResendLink,
  onResend,
  onFinishErase,
}: {
  item: ReviewItem;
  now: string;
  busy: boolean;
  error: string | null;
  onOpenDocument: (documentId: string, label: string) => void;
  onApprove: () => void;
  onReject: () => void;
  onRequest: () => void;
  onResendLink: () => void;
  onResend: () => void;
  onFinishErase: () => void;
}) {
  // a new selection remounts the panel, so ticks never carry over to another business
  const [checks, setChecks] = useState<boolean[]>(() => REVIEW_CHECKS.map(() => false));
  const completed = checks.filter(Boolean).length;
  const missing = item.status === "pending" ? missingRequired(item.documents) : [];
  const canApprove = completed === REVIEW_CHECKS.length && missing.length === 0;

  return (
    <Surface className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="min-w-0 break-all text-xs leading-[18px] text-muted">
          {item.reference} · Submitted {formatReviewDate(item.submittedAt)}
        </p>
        <StatusPill tone={statusTones[item.status]}>{statusLabels[item.status]}</StatusPill>
      </div>

      <div className="flex items-center gap-3">
        <span className="rounded-md bg-sky px-2 py-1 text-xs font-semibold leading-[18px]">{item.initials}</span>
        <div className="flex min-w-0 flex-col gap-[3px]">
          <h2 className="break-words text-lg font-semibold leading-[27px]">{item.business}</h2>
          <p className="text-sm leading-[21px] text-muted">{item.category}</p>
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        <Detail term="Business owner">{item.owner}</Detail>
        <Detail term="Plan">{item.plan}</Detail>
        <Detail term="Date of birth">{item.dateOfBirth ? formatReviewDate(item.dateOfBirth) : "—"}</Detail>
        <Detail term="ID type">{item.idType}</Detail>
        <Detail term="Phone">{item.phone}</Detail>
        <Detail term="Established">{item.establishedYear ?? "—"}</Detail>
        <Detail term="Contact email" wide>
          <span className="break-all font-semibold">{item.email}</span>
        </Detail>
        <Detail term="Business address" wide>
          {item.address === "—" ? item.location : item.address}
        </Detail>
        {item.requestedSlug ? (
          <Detail term="Requested web address" wide>
            <span className="break-all">{item.requestedSlug}</span>
          </Detail>
        ) : null}
      </dl>

      <DecisionBanner item={item} now={now} />

      {item.previousRejections.length ? (
        <div className="flex flex-col gap-1 rounded-lg bg-info-bg p-3 text-xs leading-[18px] text-info">
          <p className="font-semibold">
            This email was rejected {item.previousRejections.length === 1 ? "once" : `${item.previousRejections.length} times`} before
          </p>
          <ul className="flex flex-col gap-0.5">
            {item.previousRejections.map((rejection) => (
              <li key={rejection.rejectedAt} className="break-words">
                {formatReviewDate(rejection.rejectedAt)}: {rejection.reason}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {item.documents.length ? (
        <>
          <h3 className="text-base font-semibold leading-6">Submitted documents</h3>
          <div className="flex flex-wrap gap-[10px]">
            {item.documents.map((document) => (
              <DocumentCard key={document.key} document={document} onOpen={onOpenDocument} />
            ))}
          </div>
        </>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-lg bg-danger-bg p-3 text-xs leading-[18px] text-danger-dark">
          {error}
        </p>
      ) : null}

      {item.status === "pending" ? (
        <>
          <div className="flex items-center gap-3">
            <h3 className="text-base font-semibold leading-6">Review checklist</h3>
            <p className="text-xs leading-[18px] text-muted">
              {completed}/{REVIEW_CHECKS.length} complete
            </p>
          </div>
          <div className="flex flex-col gap-3">
            {REVIEW_CHECKS.map((label, index) => (
              <Checkbox
                key={label}
                checked={checks[index] ?? false}
                onChange={(value) => setChecks((current) => current.map((entry, i) => (i === index ? value : entry)))}
                label={label}
              />
            ))}
          </div>
          <p id="approval-hint" className="text-xs leading-[18px] text-muted">
            {missing.length
              ? `Cannot approve yet. Missing: ${missing.map((document) => document.label).join(", ")}.`
              : "Complete all three checks to approve this business."}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="form" variant="brand" disabled={!canApprove || busy} aria-describedby="approval-hint" onClick={onApprove}>
              Approve business
            </Button>
            <Button size="form" variant="secondary" disabled={busy} onClick={onRequest}>
              Request changes
            </Button>
            <Button size="form" variant="danger" disabled={busy} onClick={onReject}>
              Reject
            </Button>
          </div>
        </>
      ) : null}

      {item.status === "changes_requested" ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="form" variant="secondary" disabled={busy} onClick={onResendLink}>
            {busy ? "Sending…" : "Send a new link"}
          </Button>
          <Button size="form" variant="danger" disabled={busy} onClick={onReject}>
            Reject
          </Button>
        </div>
      ) : null}

      {item.status === "approved" || item.status === "suspended" ? (
        <div>
          <Button size="form" variant="secondary" disabled={busy} onClick={onResend}>
            {busy ? "Sending…" : "Resend approval email"}
          </Button>
        </div>
      ) : null}

      {item.erasePending ? (
        <div className="flex flex-col items-start gap-2">
          <p className="text-xs leading-[18px] text-muted">Some submitted data has not been removed yet.</p>
          <Button size="form" variant="danger" disabled={busy} onClick={onFinishErase}>
            {busy ? "Removing…" : "Finish removing data"}
          </Button>
        </div>
      ) : null}
    </Surface>
  );
}

const bannerTones = {
  pending: "bg-mist text-muted",
  changes_requested: "bg-info-bg text-info",
  overdue: "bg-warn-bg text-warn-fg",
  approved: "bg-wash text-success",
  suspended: "bg-danger-bg text-danger-dark",
  rejected: "bg-danger-bg text-danger-dark",
} as const;

function ChangeRequestSummary({ item, now }: { item: ReviewItem; now: string }) {
  const request = item.changeRequest;
  if (!request) return <p>Waiting for the applicant to send their update.</p>;
  const expired = Date.parse(request.expiresAt) <= Date.parse(now);
  return (
    <>
      {request.documents.length ? <p>Waiting for the applicant to upload: {request.documents.join(", ")}.</p> : null}
      {request.details.length ? <p>Waiting for the applicant to correct: {request.details.join(", ")}.</p> : null}
      {request.note ? <p className="break-words">Message: {request.note}</p> : null}
      <p>
        {expired ? "The link expired on " : "The link works until "}
        {formatReviewDate(request.expiresAt)}.
      </p>
    </>
  );
}

function DecisionBanner({ item, now }: { item: ReviewItem; now: string }) {
  const late = isOverdue(item, now);
  const tone = item.status === "pending" && late ? "overdue" : item.status;
  const decided = [item.decidedAt ? formatReviewDate(item.decidedAt) : null, item.decidedBy ? `by ${item.decidedBy}` : null]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={cn("flex items-start gap-[10px] rounded-lg p-3 text-xs leading-[18px]", bannerTones[tone])}>
      <Icon name="alert" className="mt-px size-[18px] shrink-0" />
      <div className="flex min-w-0 flex-col gap-0.5">
        {item.status === "changes_requested" ? (
          <ChangeRequestSummary item={item} now={now} />
        ) : item.status === "pending" ? (
          <p>
            {item.resubmittedAt ? `Resubmitted ${formatReviewDate(item.resubmittedAt)}. ` : ""}Waiting:{" "}
            {formatWaiting(daysWaiting(item.waitingSince, now))}.{" "}
            {late ? `Past the ${REVIEW_TARGET_DAYS}-day review target.` : `Within the ${REVIEW_TARGET_DAYS}-day review target.`}
          </p>
        ) : (
          <p>
            {statusLabels[item.status]}
            {item.status === "suspended" ? " after approval" : ""} {decided}
          </p>
        )}
        {item.reason ? <p className="break-words">Reason: {item.reason}</p> : null}
        {item.status === "rejected" && item.emailSent === false ? <p>The applicant has not received the rejection email.</p> : null}
      </div>
    </div>
  );
}
