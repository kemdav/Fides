"use client";

import * as React from "react";
import type {
  CreateCustomerInput,
  CustomerAccountType,
  UpdateCustomerInput,
} from "@/types/customers";
import { Icon } from "@/components/admin/icon";
import { WarningDialogIcon } from "@/components/ui/warning-dialog-icon";
import { DatePicker, inputClasses } from "@/components/ui";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/ui/modal";
import { DiscardChangesDialog } from "@/components/ui/discard-changes-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { buttonClasses } from "@/components/ui/button";
import { CONNECTION_LOST } from "@/lib/connection";

/* ------------------------------------------------------------------ Shared */

function ModalShell({
  isOpen,
  onClose,
  maxWidthClass = "max-w-[420px]",
  ariaLabelledBy,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  maxWidthClass?: string;
  ariaLabelledBy: string;
  children: React.ReactNode;
}) {
  if (!isOpen) return null;

  return (
    <Modal open onClose={onClose} labelledBy={ariaLabelledBy} closeOnBackdrop unstyled className={`w-[calc(100%-1rem)] ${maxWidthClass} overflow-visible rounded-2xl bg-white p-0 text-ink shadow-2xl`}>
      {children}
    </Modal>
  );
}

/* ------------------------------------------------------------ Status Modal */

interface StatusFeedbackModalProps {
  isOpen: boolean;
  tone?: "success" | "danger";
  title: string;
  description: string;
  inviteUrl?: string | null;
  deliveryWarning?: string | null;
  onClose: () => void;
}

export function StatusFeedbackModal({
  isOpen,
  tone = "success",
  title,
  description,
  inviteUrl,
  deliveryWarning,
  onClose,
}: StatusFeedbackModalProps) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-[420px]"
      ariaLabelledBy="customer-status-modal-title"
    >
      <div className="px-7 py-8 text-center">
        <div
          className={`mx-auto mb-5 flex size-14 items-center justify-center rounded-full border-[3px] ${
            tone === "success"
              ? "border-success text-success"
              : "border-danger text-danger"
          }`}
        >
          {tone === "success" ? (
            <Icon name="check" weight="bold" className="size-7" />
          ) : (
            <Icon name="alert" className="size-7" />
          )}
        </div>

        <h2
          id="customer-status-modal-title"
          className="text-xl font-semibold text-ink"
        >
          {title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-subtle">
          {description}
        </p>

        {inviteUrl && (
          <div className="mt-4 rounded-xl border border-hairline bg-mist p-3 text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                Account setup link
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="text-xs font-semibold text-burnt hover:text-burnt-dark"
              >
                {copied ? "Copied!" : "Copy link"}
              </button>
            </div>
            <p className="mt-1 break-all font-mono text-xs text-body">
              {inviteUrl}
            </p>
            {deliveryWarning && (
              <p className="mt-2 text-xs leading-relaxed text-burnt-dark">
                {deliveryWarning}
              </p>
            )}
          </div>
        )}

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className={buttonClasses({ variant: "brand", size: "md", className: "min-w-[140px]" })}
          >
            Done
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

/* ----------------------------------------------------------- Confirm Modal */

interface ConfirmActionModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  cancelLabel: string;
  confirmLabel: string;
  confirmTone?: "brand" | "danger" | "outline";
  cancelTone?: "outline" | "brand";
  isLoading?: boolean;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmActionModal({
  isOpen,
  title,
  description,
  cancelLabel,
  confirmLabel,
  confirmTone = "brand",
  cancelTone = "outline",
  isLoading = false,
  onCancel,
  onConfirm,
}: ConfirmActionModalProps) {
  const confirmButtonClass =
    confirmTone === "danger"
      ? "bg-danger text-white hover:bg-danger-dark"
      : confirmTone === "outline"
        ? "border border-line bg-white text-body hover:bg-mist"
        : "bg-burnt text-main hover:bg-burnt-dark";

  const cancelButtonClass =
    cancelTone === "brand"
      ? "bg-burnt text-main hover:bg-burnt-dark"
      : "border border-line bg-white text-body hover:bg-mist";

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={isLoading ? () => {} : onCancel}
      maxWidthClass="max-w-[420px]"
      ariaLabelledBy="customer-confirm-modal-title"
    >
      <div className="px-7 py-8 text-center">
        <WarningDialogIcon className="mx-auto mb-5 size-14" />

        <h2
          id="customer-confirm-modal-title"
          className="text-xl font-semibold text-ink"
        >
          {title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-subtle">
          {description}
        </p>

        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={isLoading}
            onClick={onCancel}
            className={`min-w-[120px] rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 ${cancelButtonClass}`}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={onConfirm}
            className={`min-w-[130px] rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 ${confirmButtonClass}`}
          >
            {isLoading ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

/* ------------------------------------------------------ Add Customer Modal */

interface AddCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (input: CreateCustomerInput) => Promise<{
    ok: boolean;
    error?: string;
    fieldErrors?: Record<string, string>;
  }>;
}

export function AddCustomerModal({
  isOpen,
  onClose,
  onSubmit,
}: AddCustomerModalProps) {
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [birthday, setBirthday] = React.useState("");
  const [sendInvite, setSendInvite] = React.useState(false);
  const [marketingOptIn, setMarketingOptIn] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {},
  );

  const wasOpenRef = React.useRef(false);
  React.useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;
    setFullName("");
    setEmail("");
    setPhone("");
    setBirthday("");
    setSendInvite(false);
    setMarketingOptIn(false);
    setError(null);
    setFieldErrors({});
  }, [isOpen]);

  const hasValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setFieldErrors({});
    try {
      const res = await onSubmit({
        fullName,
        email,
        phone,
        birthday,
        marketingOptIn,
        sendInvite: hasValidEmail ? sendInvite : false,
      });
      if (!res.ok) {
        setError(res.error ?? "Unable to add customer.");
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      }
    } catch {
      setError(CONNECTION_LOST);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={submitting ? () => {} : onClose}
      maxWidthClass="max-w-[540px]"
      ariaLabelledBy="add-customer-modal-title"
    >
      <form onSubmit={handleSubmit} className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="add-customer-modal-title"
              className="font-display text-2xl text-ink"
            >
              Add Customer
            </h2>
            <p className="mt-0.5 text-xs text-subtle">
              Create a walk-in record without requiring an account.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-subtle hover:bg-mist hover:text-ink"
          >
            <Icon name="close" className="size-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-xs font-medium text-danger-dark">
            {error}
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="add-customer-name"
              className="block text-xs font-semibold text-ink"
            >
              Full name<span className="text-danger">*</span>
            </label>
            <input
              id="add-customer-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ari Mendoza"
              className={cn(inputClasses(false, false), "mt-1.5")}
            />
            {fieldErrors.fullName && (
              <p className="mt-1 text-xs text-danger">
                {fieldErrors.fullName}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="add-customer-email"
              className="block text-xs font-semibold text-ink"
            >
              Email address
            </label>
            <input
              id="add-customer-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (!e.target.value.trim()) setSendInvite(false);
              }}
              placeholder="ari.mendoza@gmail.com"
              className={cn(inputClasses(false, false), "mt-1.5")}
            />
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-danger">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="add-customer-phone"
              className="block text-xs font-semibold text-ink"
            >
              Phone number<span className="text-danger">*</span>
            </label>
            <input
              id="add-customer-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+63 917 555 0142"
              className={cn(inputClasses(false, false), "mt-1.5")}
            />
            {fieldErrors.phone && (
              <p className="mt-1 text-xs text-danger">
                {fieldErrors.phone}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="add-customer-birthday"
              className="block text-xs font-semibold text-ink"
            >
              Birthday
            </label>
            <DatePicker
              id="add-customer-birthday"
              className="mt-1.5"
              value={birthday}
              max={new Date().toISOString().slice(0, 10)}
              minYear={1900}
              placeholder="Select birthday"
              ariaLabel="Choose birthday"
              onChange={setBirthday}
            />
          </div>
        </div>

        <div className="mt-5 border-t border-hairline pt-4">
          <p className="text-xs font-semibold text-ink">Account</p>
          <p className="mt-1 text-xs font-medium text-body">
            Walk-in record
          </p>
          <p className="mt-0.5 text-xs text-glyph">
            Account status is based on registration and cannot be changed here.
          </p>

          <div className="mt-4 space-y-3">
            <div>
              <Checkbox
                disabled={!hasValidEmail}
                checked={hasValidEmail && sendInvite}
                onChange={setSendInvite}
                className="text-xs font-medium text-ink"
                label={<span>Send account invite</span>}
              />
              <p className="mt-1 pl-6 text-xs text-glyph">
                {hasValidEmail
                  ? "Sends a setup link so the customer can create a password later."
                  : "Add an email address to send an invite."}
              </p>
            </div>

            <div>
              <Checkbox
                checked={marketingOptIn}
                onChange={setMarketingOptIn}
                className="text-xs font-medium text-ink"
                label={<span>Send occasional offers (marketing consent)</span>}
              />
              <p className="mt-1 pl-6 text-xs text-glyph">
                Optional. Unchecked by default. Record the customer&apos;s
                permission before enabling.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-hairline pt-4">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className={buttonClasses({ variant: "outline", size: "xs" })}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={buttonClasses({ variant: "brand", size: "xs" })}
          >
            {submitting ? "Adding…" : "Add customer"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* ----------------------------------------------------- Edit Customer Modal */

interface EditCustomerModalProps {
  isOpen: boolean;
  initialValues: {
    fullName: string;
    email: string;
    phone: string;
    birthday: string;
    marketingOptIn: boolean;
    accountType: CustomerAccountType;
  };
  onClose: () => void;
  onSubmit: (input: UpdateCustomerInput) => Promise<{
    ok: boolean;
    error?: string;
    fieldErrors?: Record<string, string>;
  }>;
}

export function EditCustomerModal({
  isOpen,
  initialValues,
  onClose,
  onSubmit,
}: EditCustomerModalProps) {
  const [fullName, setFullName] = React.useState(initialValues.fullName);
  const [email, setEmail] = React.useState(initialValues.email);
  const [phone, setPhone] = React.useState(initialValues.phone);
  const [birthday, setBirthday] = React.useState(initialValues.birthday);
  const [marketingOptIn, setMarketingOptIn] = React.useState(
    initialValues.marketingOptIn,
  );
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {},
  );
  const [showDiscardConfirm, setShowDiscardConfirm] = React.useState(false);

  const wasOpenRef = React.useRef(false);
  React.useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;
    setFullName(initialValues.fullName);
    setEmail(initialValues.email);
    setPhone(initialValues.phone);
    setBirthday(initialValues.birthday);
    setMarketingOptIn(initialValues.marketingOptIn);
    setError(null);
    setFieldErrors({});
    setShowDiscardConfirm(false);
  }, [isOpen, initialValues]);

  const isDirty =
    fullName !== initialValues.fullName ||
    email !== initialValues.email ||
    phone !== initialValues.phone ||
    birthday !== initialValues.birthday ||
    marketingOptIn !== initialValues.marketingOptIn;

  const requestClose = () => {
    if (submitting) return;
    if (isDirty) {
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !isDirty) return;
    setSubmitting(true);
    setError(null);
    setFieldErrors({});
    try {
      const res = await onSubmit({
        fullName,
        email,
        phone,
        birthday,
        marketingOptIn,
      });
      if (!res.ok) {
        setError(res.error ?? "Unable to save changes.");
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      }
    } catch {
      setError(CONNECTION_LOST);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <ModalShell
        isOpen={isOpen && !showDiscardConfirm}
        onClose={requestClose}
        maxWidthClass="max-w-[540px]"
        ariaLabelledBy="edit-customer-modal-title"
      >
        <form onSubmit={handleSubmit} className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2
                id="edit-customer-modal-title"
                className="font-display text-2xl text-ink"
              >
                Edit Customer
              </h2>
              <p className="mt-0.5 text-xs text-subtle">
                Update contact details and account preferences.
              </p>
            </div>
            <button
              type="button"
              onClick={requestClose}
              aria-label="Close modal"
              className="rounded-lg p-1 text-subtle hover:bg-mist hover:text-ink"
            >
              <Icon name="close" className="size-5" />
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-xs font-medium text-danger-dark">
              {error}
            </div>
          )}

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-customer-name"
                className="block text-xs font-semibold text-ink"
              >
                Full name<span className="text-danger">*</span>
              </label>
              <input
                id="edit-customer-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={cn(inputClasses(false, false), "mt-1.5")}
              />
              {fieldErrors.fullName && (
                <p className="mt-1 text-xs text-danger">
                  {fieldErrors.fullName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="edit-customer-email"
                className="block text-xs font-semibold text-ink"
              >
                Email address
              </label>
              <input
                id="edit-customer-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={cn(inputClasses(false, false), "mt-1.5")}
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-danger">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="edit-customer-phone"
                className="block text-xs font-semibold text-ink"
              >
                Phone number<span className="text-danger">*</span>
              </label>
              <input
                id="edit-customer-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={cn(inputClasses(false, false), "mt-1.5")}
              />
              {fieldErrors.phone && (
                <p className="mt-1 text-xs text-danger">
                  {fieldErrors.phone}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="edit-customer-birthday"
                className="block text-xs font-semibold text-ink"
              >
                Birthday
              </label>
              <DatePicker
              id="edit-customer-birthday"
              className="mt-1.5"
              value={birthday}
              max={new Date().toISOString().slice(0, 10)}
              minYear={1900}
              placeholder="Select birthday"
              ariaLabel="Choose birthday"
              onChange={setBirthday}
            />
            </div>
          </div>

          <div className="mt-5 border-t border-hairline pt-4">
            <p className="text-xs font-semibold text-ink">Account</p>
            <p className="mt-1 text-xs font-medium text-body">
              {initialValues.accountType === "registered"
                ? "Registered account"
                : "Walk-in record"}
            </p>
            <p className="mt-0.5 text-xs text-glyph">
              Account status is based on registration and cannot be changed
              here.
            </p>

            <div className="mt-4">
              <Checkbox
                checked={marketingOptIn}
                onChange={setMarketingOptIn}
                className="text-xs font-medium text-ink"
                label={<span>Send occasional offers (marketing consent)</span>}
              />
              <p className="mt-1 pl-6 text-xs text-glyph">
                Optional. Unchecked by default. Record the customer&apos;s
                permission before enabling.
              </p>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-hairline pt-4">
            <span className="text-xs text-subtle">
              {isDirty ? "Unsaved changes" : "No unsaved changes"}
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={requestClose}
                className={buttonClasses({ variant: "outline", size: "xs" })}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !isDirty}
                className={buttonClasses({ variant: "brand", size: "xs" })}
              >
                {submitting ? "Saving…" : "Save customer"}
              </button>
            </div>
          </div>
        </form>
      </ModalShell>

      {showDiscardConfirm && <DiscardChangesDialog
        onKeepEditing={() => setShowDiscardConfirm(false)}
        onDiscard={() => {
          setShowDiscardConfirm(false);
          onClose();
        }}
      />}
    </>
  );
}

/* ------------------------------------------------------------ Erase Modal */

interface EraseCustomerModalProps {
  isOpen: boolean;
  confirmationWord: string;
  isLoading?: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

/** a typed confirmation, because erasing cannot be undone */
export function EraseCustomerModal({ isOpen, isLoading = false, onCancel, ...form }: EraseCustomerModalProps) {
  return (
    <ModalShell isOpen={isOpen} onClose={isLoading ? () => {} : onCancel} maxWidthClass="max-w-[460px]" ariaLabelledBy="customer-erase-modal-title">
      <EraseCustomerForm isLoading={isLoading} onCancel={onCancel} {...form} />
    </ModalShell>
  );
}

// mounted only while the dialog is open, so the typed word starts empty each time
function EraseCustomerForm({ confirmationWord, isLoading = false, error, onCancel, onConfirm }: Omit<EraseCustomerModalProps, "isOpen">) {
  const [typed, setTyped] = React.useState("");
  const inputId = React.useId();
  const matches = typed.trim() === confirmationWord;

  return (
      <form
        className="px-7 py-8 text-center"
        onSubmit={(event) => {
          event.preventDefault();
          if (matches && !isLoading) void onConfirm();
        }}
      >
        <WarningDialogIcon className="mx-auto mb-5 size-14" />
        <h2 id="customer-erase-modal-title" className="text-xl font-semibold text-ink">
          Erase personal data?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-subtle">
          The name, contact details, birthday, notes and invitations will be permanently removed. Appointments and payments stay without any personal details.
          Export the data first if the customer asked for a copy. This cannot be undone.
        </p>

        <label htmlFor={inputId} className="mt-5 block text-left text-xs font-semibold text-ink">
          Type {confirmationWord} to confirm
        </label>
        <input
          id={inputId}
          value={typed}
          autoComplete="off"
          disabled={isLoading}
          onChange={(event) => setTyped(event.target.value)}
          className={cn(inputClasses(false), "mt-2")}
        />
        {error ? (
          <p role="alert" className="mt-3 text-left text-xs font-medium text-danger-text">
            {error}
          </p>
        ) : null}

        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={isLoading}
            onClick={onCancel}
            className="min-w-[120px] rounded-lg border border-line bg-white px-4 py-2.5 text-sm font-semibold text-body transition-colors hover:bg-mist disabled:opacity-50"
          >
            Keep data
          </button>
          <button
            type="submit"
            disabled={!matches || isLoading}
            className="min-w-[130px] rounded-lg bg-danger px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-danger-dark disabled:opacity-50"
          >
            {isLoading ? "Erasing…" : "Erase data"}
          </button>
        </div>
      </form>
  );
}
