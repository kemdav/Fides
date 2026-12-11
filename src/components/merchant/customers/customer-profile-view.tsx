"use client";

import { buttonClasses } from "@/components/ui/button";
import * as React from "react";
import { Icon } from "@/components/admin/icon";
import Link from "next/link";
import { MerchantSidebar } from "@/components/merchant/merchant-sidebar";
import { Surface } from "@/components/admin/primitives";
import {
  addCustomerNoteAction,
  cancelCustomerInviteAction,
  getCustomerProfileAction,
  sendCustomerInviteAction,
  setCustomerArchivedAction,
  updateCustomerAction,
} from "@/app/actions/customers";
import { deleteCustomerNoteAction, editCustomerNoteAction } from "@/app/actions/customer-notes";
import { eraseCustomerDataAction, exportCustomerDataAction } from "@/app/actions/customer-privacy";
import { downloadTextFile } from "@/lib/download";
import { ERASE_CONFIRMATION } from "@/features/customer-privacy/schema";
import type { ExportFormat } from "@/features/customer-privacy/model";
import type {
  CustomerProfileWorkspaceData,
  CustomerVisitItem,
  UpdateCustomerInput,
} from "@/types/customers";
import {
  ConfirmActionModal,
  EditCustomerModal,
  EraseCustomerModal,
  StatusFeedbackModal,
} from "./customer-modals";
import {
  formatAppointmentStatusLabel,
  formatDateTimeManila,
  formatPesoCents,
  formatShortDate,
  getInitials,
} from "./customer-formatters";
import { inputClasses } from "@/components/ui";
import { cn } from "@/lib/utils";
import { DbAppointmentStatusPill } from "@/components/merchant/appointment-status-pill";
import { CustomerNoteRow } from "./customer-note-row";
import { CustomerPrivacyCard } from "./customer-privacy-card";
import { EmptyState } from "@/components/ui/empty-state";
import { StackTable } from "@/components/ui/stack-table";
import { CONNECTION_LOST } from "@/lib/connection";

function PaymentStatusPill({
  status,
}: {
  status: CustomerVisitItem["paymentStatus"];
}) {
  const map: Record<
    CustomerVisitItem["paymentStatus"],
    { label: string; cls: string }
  > = {
    paid: { label: "Paid", cls: "bg-success/15 text-success" },
    unpaid: { label: "Unpaid", cls: "bg-danger-bg text-danger" },
    pending: { label: "Pending", cls: "bg-warn-bg text-warn-fg" },
    refunded: { label: "Refunded", cls: "bg-hairline text-muted" },
    voided: { label: "Voided", cls: "bg-hairline text-muted" },
    failed: { label: "Failed", cls: "bg-danger-bg text-danger" },
  };
  const cfg = map[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}

interface CustomerProfileViewProps {
  initialData: CustomerProfileWorkspaceData;
  basePath?: string;
}

export function CustomerProfileView({
  initialData,
  basePath = "",
}: CustomerProfileViewProps) {
  const [data, setData] =
    React.useState<CustomerProfileWorkspaceData>(initialData);
  const { meta, customer, privacy } = data;
  const erased = customer.erasedAt !== null;

  const [noteInput, setNoteInput] = React.useState("");
  const [postingNote, setPostingNote] = React.useState(false);
  const [showInviteHistory, setShowInviteHistory] = React.useState(false);
  const [showAllVisits, setShowAllVisits] = React.useState(false);
  const [editingNoteId, setEditingNoteId] = React.useState<string | null>(null);
  const [noteDraft, setNoteDraft] = React.useState("");
  const [savingNote, setSavingNote] = React.useState(false);
  const [noteToDelete, setNoteToDelete] = React.useState<string | null>(null);
  const [exporting, setExporting] = React.useState<ExportFormat | null>(null);
  const [showEraseModal, setShowEraseModal] = React.useState(false);
  const [eraseError, setEraseError] = React.useState<string | null>(null);

  const [showEditModal, setShowEditModal] = React.useState(false);
  const [showArchiveModal, setShowArchiveModal] = React.useState(false);
  const [showResendModal, setShowResendModal] = React.useState(false);
  const [showCancelInviteModal, setShowCancelInviteModal] =
    React.useState(false);
  const [actionBusy, setActionBusy] = React.useState(false);
  const [errorBanner, setErrorBanner] = React.useState<string | null>(null);

  const [statusModal, setStatusModal] = React.useState<{
    title: string;
    description: string;
    inviteUrl?: string | null;
    deliveryWarning?: string | null;
  } | null>(null);

  const refreshProfile = React.useCallback(async () => {
    const res = await getCustomerProfileAction(meta.tenantId, customer.id);
    if (res.success && res.data) {
      setData(res.data);
    }
  }, [meta.tenantId, customer.id]);

  const handleEditCustomer = async (input: UpdateCustomerInput) => {
    const res = await updateCustomerAction(meta.tenantId, customer.id, input);
    if (!res.success) {
      return { ok: false, error: res.error, fieldErrors: res.fieldErrors };
    }
    setShowEditModal(false);
    await refreshProfile();
    setStatusModal({
      title: "Customer Changes Saved",
      description: "Contact details and account preferences were saved.",
    });
    return { ok: true };
  };

  const handleArchiveToggle = async (archive: boolean) => {
    setActionBusy(true);
    setErrorBanner(null);
    try {
      const res = await setCustomerArchivedAction(
        meta.tenantId,
        customer.id,
        archive,
      );
      if (!res.success) {
        setErrorBanner(res.error);
        return;
      }
      setShowArchiveModal(false);
      await refreshProfile();
      setStatusModal({
        title: archive ? "Customer Archived" : "Customer Restored",
        description: archive
          ? "This record is hidden from the active registry. Visit history and notes remain preserved."
          : "This record is active in your customer registry again.",
      });
    } catch {
      setErrorBanner(CONNECTION_LOST);
    } finally {
      setActionBusy(false);
    }
  };

  const handleSendInvite = async () => {
    setActionBusy(true);
    setErrorBanner(null);
    try {
      const res = await sendCustomerInviteAction(meta.tenantId, customer.id);
      if (!res.success) {
        setErrorBanner(res.error);
        return;
      }
      setShowResendModal(false);
      await refreshProfile();
      setStatusModal({
        title: "Invitation Sent",
        description: "The invite link has been sent successfully.",
        inviteUrl: res.data?.inviteUrl ?? null,
        deliveryWarning: res.data?.deliveryWarning ?? null,
      });
    } catch {
      setErrorBanner(CONNECTION_LOST);
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancelInvite = async () => {
    setActionBusy(true);
    setErrorBanner(null);
    try {
      const res = await cancelCustomerInviteAction(meta.tenantId, customer.id);
      if (!res.success) {
        setErrorBanner(res.error);
        return;
      }
      setShowCancelInviteModal(false);
      await refreshProfile();
      setStatusModal({
        title: "Invitation Canceled",
        description: "The invite link has been canceled successfully.",
      });
    } catch {
      setErrorBanner(CONNECTION_LOST);
    } finally {
      setActionBusy(false);
    }
  };

  const handlePostNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim() || postingNote) return;
    setPostingNote(true);
    setErrorBanner(null);
    try {
      const res = await addCustomerNoteAction(
        meta.tenantId,
        customer.id,
        noteInput,
      );
      if (!res.success) {
        setErrorBanner(res.error);
        return;
      }
      setNoteInput("");
      await refreshProfile();
    } catch {
      setErrorBanner(CONNECTION_LOST);
    } finally {
      setPostingNote(false);
    }
  };

  const startEditNote = (noteId: string, body: string) => {
    setEditingNoteId(noteId);
    setNoteDraft(body);
    setErrorBanner(null);
  };

  const handleSaveNote = async () => {
    if (!editingNoteId || savingNote) return;
    setSavingNote(true);
    setErrorBanner(null);
    try {
      const res = await editCustomerNoteAction({ tenantId: meta.tenantId, noteId: editingNoteId, body: noteDraft });
      if (!res.ok) {
        setErrorBanner(res.error);
        return;
      }
      setEditingNoteId(null);
      await refreshProfile();
    } catch {
      setErrorBanner(CONNECTION_LOST);
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async () => {
    if (!noteToDelete) return;
    setActionBusy(true);
    setErrorBanner(null);
    try {
      const res = await deleteCustomerNoteAction({ tenantId: meta.tenantId, noteId: noteToDelete });
      if (!res.ok) {
        setNoteToDelete(null);
        setErrorBanner(res.error);
        return;
      }
      setNoteToDelete(null);
      await refreshProfile();
      setStatusModal({ title: "Note Deleted", description: "The note was removed from this customer." });
    } catch {
      setErrorBanner(CONNECTION_LOST);
    } finally {
      setActionBusy(false);
    }
  };

  const handleExport = async (format: ExportFormat) => {
    setExporting(format);
    setErrorBanner(null);
    try {
      const res = await exportCustomerDataAction({ tenantId: meta.tenantId, customerId: customer.id, format });
      if (!res.ok) {
        setErrorBanner(res.error);
        return;
      }
      downloadTextFile(res.value.fileName, res.value.content, res.value.mimeType);
      await refreshProfile();
      setStatusModal({ title: "Data Exported", description: "The customer's personal data was downloaded. Share it only with the customer who asked for it." });
    } catch {
      setErrorBanner(CONNECTION_LOST);
    } finally {
      setExporting(null);
    }
  };

  const handleErase = async () => {
    setActionBusy(true);
    setEraseError(null);
    try {
      const res = await eraseCustomerDataAction({ tenantId: meta.tenantId, customerId: customer.id, confirmation: ERASE_CONFIRMATION });
      if (!res.ok) {
        setEraseError(res.error);
        return;
      }
      setShowEraseModal(false);
      await refreshProfile();
      setStatusModal({ title: "Personal Data Erased", description: "The customer's personal details were removed. Appointments and payments are kept anonymously." });
    } catch {
      setEraseError(CONNECTION_LOST);
    } finally {
      setActionBusy(false);
    }
  };

  const visibleVisits = showAllVisits
    ? customer.visits
    : customer.visits.slice(0, 5);

  const inviteBadge =
    customer.inviteStatus === "registered"
      ? { label: "Registered", cls: "bg-success/15 text-success" }
      : customer.inviteStatus === "invite_sent"
        ? { label: "Invite sent", cls: "bg-warn-bg text-warn-fg" }
        : customer.inviteStatus === "invite_expired"
          ? { label: "Invite expired", cls: "bg-danger-bg text-danger" }
          : { label: "Invite not sent", cls: "bg-info-bg text-info" };

  const customersHref = `${basePath}/dashboard/customers`;
  const appointmentsHref = `${basePath}/dashboard/appointments`;

  return (
    <div className="flex min-h-dvh flex-col bg-powder text-ink lg:h-dvh lg:flex-row lg:overflow-hidden">
      <MerchantSidebar
        businessName={meta.businessName}
        userName={meta.userName}
        userEmail={meta.userEmail}
        userRole={meta.userRole}
        basePath={basePath}
      />

      <div className="min-w-0 flex-1 lg:h-dvh lg:overflow-y-auto">
      <main className="flex w-full min-w-0 flex-col gap-5 p-4 sm:p-6 lg:p-8">
        <div>
          <Link
            href={customersHref}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-burnt hover:text-burnt-dark"
          >
            <Icon name="arrow-left" weight="medium" className="size-3.5" />
            <span>Back to customers</span>
          </Link>
        </div>

        {/* Page Heading */}
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-[28px] leading-[36px] text-ink sm:text-[32px] sm:leading-[40px]">
              Customer Profile
            </h1>
            <p className="mt-1 text-sm text-subtle">
              View customer information, account access, notes, and visit
              history.
            </p>
          </div>
          <Link className={buttonClasses({ variant: "brand", size: "form", className: "inline-flex h-10 items-center justify-center rounded-lg border-2 border-burnt bg-white px-4 text-xs font-semibold text-burnt transition-colors hover:bg-burnt/10" })}
            href={appointmentsHref}
          >
            Book appointment
          </Link>
        </header>

        {errorBanner && (
          <div
            role="alert"
            className="rounded-xl border border-danger/30 bg-danger-bg px-4 py-3 text-sm font-medium text-danger-dark"
          >
            {errorBanner}
          </div>
        )}

        {/* Top Summary Card */}
        <Surface className="rounded-xl border border-hairline bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-mist pb-5">
            <div className="flex items-center gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-mist text-sm font-semibold text-body">
                {getInitials(customer.fullName)}
              </div>
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  {customer.fullName}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {customer.accountType === "registered" ? (
                    <span className="inline-flex items-center rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success">
                      Registered account
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-burnt/10 px-2.5 py-0.5 text-xs font-semibold text-burnt-dark">
                      Walk-in record
                    </span>
                  )}
                  {erased && (
                    <span className="inline-flex items-center rounded-full bg-danger-bg px-2.5 py-0.5 text-xs font-semibold text-danger">
                      Data erased
                    </span>
                  )}
                  {customer.archivedAt && !erased && (
                    <span className="inline-flex items-center rounded-full bg-hairline px-2.5 py-0.5 text-xs font-semibold text-muted">
                      Archived
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {erased ? null : (<>
              <button
                type="button"
                onClick={() => setShowEditModal(true)}
                className={buttonClasses({ variant: "outline", size: "xs" })}
              >
                Edit customer
              </button>
              {customer.archivedAt ? (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => void handleArchiveToggle(false)}
                  className="h-9 rounded-lg bg-success px-4 text-xs font-semibold text-white transition-colors hover:bg-success-deep disabled:opacity-50"
                >
                  Restore customer
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowArchiveModal(true)}
                  className={buttonClasses({ variant: "danger", size: "xs" })}
                >
                  Archive customer
                </button>
              )}
              </>)}
            </div>
          </div>

          {/* 5-Column Contact & Metrics Strip */}
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <div>
              <p className="text-xs font-medium text-subtle">
                Email address
              </p>
              <p
                className={`mt-1 text-sm font-medium ${
                  customer.email ? "text-ink" : "italic text-glyph"
                }`}
              >
                {customer.email ?? "No email added"}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-subtle">
                Phone number
              </p>
              <p className="mt-1 text-sm font-medium text-ink">
                {customer.phone ?? "—"}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-subtle">
                Last visit
              </p>
              <p className="mt-1 text-sm font-medium text-ink">
                {formatShortDate(customer.lastVisitAt)}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-subtle">
                Total visits
              </p>
              <p className="mt-1 text-xl font-bold text-ink">
                {customer.totalVisits}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-subtle">
                Lifetime spend
              </p>
              <p className="mt-1 text-xl font-bold text-ink">
                {formatPesoCents(customer.lifetimeSpendCents)}
              </p>
            </div>
          </div>
        </Surface>

        {/* Middle 2-Column Row: Account Status + Internal Notes */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Account Status Card */}
          <Surface className="rounded-xl border border-hairline bg-white p-5 sm:p-6 lg:col-span-5">
            <div className="flex items-center gap-2.5">
              <h3 className="text-base font-semibold text-ink">
                Account Status
              </h3>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${inviteBadge.cls}`}
              >
                {inviteBadge.label}
              </span>
            </div>

            {erased ? (
              <p className="mt-3 text-xs leading-relaxed text-muted">
                This record was erased, so it can no longer be invited or edited.
              </p>
            ) : customer.accountType === "registered" ? (
              <p className="mt-3 text-xs leading-relaxed text-muted">
                This customer has a registered account. No invitation is needed.
              </p>
            ) : customer.activeInvite ? (
              <div className="mt-3 space-y-3">
                <p className="text-xs leading-relaxed text-body">
                  Sent {formatShortDate(customer.activeInvite.sentAt)}
                  {customer.activeInvite.invitedByName
                    ? ` by ${customer.activeInvite.invitedByName}`
                    : ""}
                  . Awaiting acceptance.
                </p>
                <p className="text-xs text-subtle">
                  Invite email:{" "}
                  <span className="font-medium text-body">
                    {customer.activeInvite.email}
                  </span>
                </p>
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => setShowResendModal(true)}
                    className={buttonClasses({ variant: "brand-outline", size: "xs" })}
                  >
                    Resend invite
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => setShowCancelInviteModal(true)}
                    className={buttonClasses({ variant: "outline", size: "xs" })}
                  >
                    Cancel invite
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-glyph">
                  An invite connects the existing record after acceptance;
                  visits and notes stay together.
                </p>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <p className="text-xs leading-relaxed text-body">
                  This walk-in record is not linked to a registered account.
                </p>
                <p className="text-xs text-subtle">
                  Invite email:{" "}
                  {customer.email ? (
                    <span className="font-medium text-body">
                      {customer.email}
                    </span>
                  ) : (
                    <span className="italic text-glyph">
                      Add an email address to send an invite.
                    </span>
                  )}
                </p>

                {customer.email ? (
                  <div className="pt-1">
                    <button
                      type="button"
                      disabled={actionBusy || Boolean(customer.archivedAt)}
                      onClick={() => {
                        if (customer.invitations.length > 0) {
                          setShowResendModal(true);
                        } else {
                          void handleSendInvite();
                        }
                      }}
                      className={buttonClasses({ variant: "brand-outline", size: "xs" })}
                    >
                      {customer.invitations.length > 0
                        ? "Resend invite"
                        : "Send invite"}
                    </button>
                  </div>
                ) : (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowEditModal(true)}
                      className={buttonClasses({ variant: "outline", size: "xs" })}
                    >
                      Add email address
                    </button>
                  </div>
                )}

                <p className="text-xs leading-relaxed text-glyph">
                  An invite connects the existing record after acceptance;
                  visits and notes stay together.
                </p>
              </div>
            )}

            {/* Expandable Invitation History */}
            <div className="mt-5 border-t border-mist pt-3">
              <button
                type="button"
                onClick={() => setShowInviteHistory((prev) => !prev)}
                className="flex items-center gap-2 text-xs font-medium text-subtle hover:text-ink"
              >
                <span aria-hidden="true">✉</span>
                <span>Invitation history ({customer.invitations.length})</span>
              </button>

              {showInviteHistory && (
                <div className="mt-3 space-y-2">
                  {customer.invitations.length === 0 ? (
                    <EmptyState compact title="No Invitations Yet" description="Invitations you send show up here." />
                  ) : (
                    customer.invitations.map((inv) => (
                      <div
                        key={inv.id}
                        className="rounded-lg border border-mist bg-mist px-3 py-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-ink">
                            {inv.email}
                          </span>
                          <span className="rounded-full bg-mist px-2 py-0.5 text-xs font-semibold capitalize text-muted">
                            {inv.effectiveStatus}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-subtle">
                          Sent {formatDateTimeManila(inv.sentAt)}
                          {inv.invitedByName
                            ? ` · by ${inv.invitedByName}`
                            : ""}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </Surface>

          {/* Internal Notes Card */}
          <Surface className="rounded-xl border border-hairline bg-white p-5 sm:p-6 lg:col-span-7">
            <h3 className="text-base font-semibold text-ink">
              Internal Notes
            </h3>
            <p className="mt-1 text-xs text-subtle">
              Visible to staff only. Newest notes appear first.
            </p>

            {erased ? null : (
            <form onSubmit={handlePostNote} className="mt-4">
              <label
                htmlFor="internal-note-input"
                className="block text-xs font-semibold text-ink"
              >
                Add a note for staff
              </label>
              <textarea
                id="internal-note-input"
                rows={2}
                maxLength={1000}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Add a note (not visible to the customer)"
                className={cn(inputClasses(false, true), "mt-2")}
              />
              <div className="mt-2.5">
                <button
                  type="submit"
                  disabled={!noteInput.trim() || postingNote}
                  className={buttonClasses({ variant: "outline", size: "xs" })}
                >
                  {postingNote ? "Posting…" : "Post note"}
                </button>
              </div>
            </form>
            )}

            {customer.notes.length > 0 && (
              <div className="mt-5 divide-y divide-mist border-t border-mist">
                {customer.notes.map((note) => (
                  <CustomerNoteRow
                    key={note.id}
                    note={note}
                    editing={editingNoteId === note.id}
                    draft={noteDraft}
                    saving={savingNote}
                    onEdit={() => startEditNote(note.id, note.body)}
                    onDraftChange={setNoteDraft}
                    onSave={() => void handleSaveNote()}
                    onCancel={() => setEditingNoteId(null)}
                    onDelete={() => setNoteToDelete(note.id)}
                  />
                ))}
              </div>
            )}
          </Surface>
        </div>

        {privacy.canManage ? (
          <CustomerPrivacyCard
            erased={erased}
            log={privacy.log}
            exporting={exporting}
            onExport={(format) => void handleExport(format)}
            onErase={() => {
              setEraseError(null);
              setShowEraseModal(true);
            }}
          />
        ) : null}

        {/* Visit History Card */}
        <Surface className="rounded-xl border border-hairline bg-white p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mist px-6 py-4">
            <h3 className="text-base font-semibold text-ink">
              Visit History
            </h3>
            {customer.visits.length > 5 && (
              <button
                type="button"
                onClick={() => setShowAllVisits((prev) => !prev)}
                className={buttonClasses({ variant: "outline", size: "sm" })}
              >
                {showAllVisits
                  ? "Show recent 5"
                  : `View all ${customer.visits.length} visits`}
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <StackTable className="w-full min-w-[700px] border-collapse text-left">
              <thead>
                <tr className="border-b border-mist text-xs font-semibold uppercase tracking-wide text-subtle">
                  <th className="px-6 py-3.5">Visit date</th>
                  <th className="px-4 py-3.5">Service</th>
                  <th className="px-4 py-3.5">Staff</th>
                  <th className="px-4 py-3.5">Appointment status</th>
                  <th className="px-4 py-3.5 text-right">Amount</th>
                  <th className="px-6 py-3.5 text-right">Payment status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mist text-xs">
                {visibleVisits.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-2"><div className="sticky left-0 w-[calc(100vw-5rem)] max-w-full"><EmptyState compact title="No Visits Yet" description="Appointments for this customer show up here." /></div></td>
                  </tr>
                ) : (
                  visibleVisits.map((visit) => (
                    <tr key={visit.id} className="hover:bg-mist">
                      <td className="px-6 py-4 font-medium text-ink">
                        {formatShortDate(visit.visitDate)}
                      </td>
                      <td className="px-4 py-4 text-body">
                        {visit.serviceName}
                      </td>
                      <td className="px-4 py-4 text-body">
                        {visit.staffName}
                      </td>
                      <td className="px-4 py-4">
                        <DbAppointmentStatusPill
                          status={visit.appointmentStatus}
                          label={formatAppointmentStatusLabel(visit.appointmentStatus)}
                        />
                      </td>
                      <td className="px-4 py-4 text-right font-semibold text-ink">
                        {formatPesoCents(visit.amountCents)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <PaymentStatusPill status={visit.paymentStatus} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </StackTable>
          </div>

          <div className="border-t border-mist px-6 py-3 text-xs text-glyph">
            Showing {visibleVisits.length} of {customer.visits.length} visits
            &middot; Includes completed, upcoming, no-show, and cancelled
            appointments.
          </div>
        </Surface>
      </main>
      </div>

      {/* Modals */}
      <EditCustomerModal
        isOpen={showEditModal}
        initialValues={{
          fullName: customer.fullName,
          email: customer.email ?? "",
          phone: customer.phone ?? "",
          birthday: customer.birthday ?? "",
          marketingOptIn: customer.marketingOptIn,
          accountType: customer.accountType,
        }}
        onClose={() => setShowEditModal(false)}
        onSubmit={handleEditCustomer}
      />

      <ConfirmActionModal
        isOpen={showArchiveModal}
        title="Archive customer record?"
        description="Hide this record from the active registry. Existing appointments, payments, and notes are kept. You can restore the record later."
        cancelLabel="Keep active"
        confirmLabel="Confirm archive"
        confirmTone="danger"
        isLoading={actionBusy}
        onCancel={() => setShowArchiveModal(false)}
        onConfirm={() => handleArchiveToggle(true)}
      />

      <ConfirmActionModal
        isOpen={showResendModal}
        title="Resend invite link?"
        description="Send a new account setup link to the saved email. The previous link will stop working. The customer record is retained."
        cancelLabel="Cancel"
        confirmLabel="Resend invite"
        confirmTone="brand"
        isLoading={actionBusy}
        onCancel={() => setShowResendModal(false)}
        onConfirm={handleSendInvite}
      />

      <ConfirmActionModal
        isOpen={showCancelInviteModal}
        title="Cancel this invitation?"
        description="The account setup link will stop working. This walk-in record, visit history, and internal notes will be kept."
        cancelLabel="Keep invite"
        cancelTone="brand"
        confirmLabel="Cancel invite"
        confirmTone="outline"
        isLoading={actionBusy}
        onCancel={() => setShowCancelInviteModal(false)}
        onConfirm={handleCancelInvite}
      />

      <ConfirmActionModal
        isOpen={noteToDelete !== null}
        title="Delete this note?"
        description="The note is removed for everyone on your team. This cannot be undone."
        cancelLabel="Keep note"
        confirmLabel="Delete note"
        confirmTone="danger"
        isLoading={actionBusy}
        onCancel={() => setNoteToDelete(null)}
        onConfirm={handleDeleteNote}
      />

      <EraseCustomerModal
        isOpen={showEraseModal}
        confirmationWord={ERASE_CONFIRMATION}
        isLoading={actionBusy}
        error={eraseError}
        onCancel={() => setShowEraseModal(false)}
        onConfirm={handleErase}
      />

      <StatusFeedbackModal
        isOpen={Boolean(statusModal)}
        title={statusModal?.title ?? ""}
        description={statusModal?.description ?? ""}
        inviteUrl={statusModal?.inviteUrl}
        deliveryWarning={statusModal?.deliveryWarning}
        onClose={() => setStatusModal(null)}
      />
    </div>
  );
}
