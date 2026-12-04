"use client";

import * as React from "react";
import { subdomainSchema } from "@/lib/validations/website-settings";
import { updateTenantSubdomainAction } from "@/app/actions/website-settings";
import { Modal } from "@/components/ui/modal";
import { useDiscardChanges } from "@/components/ui/discard-changes-dialog";
import { Icon } from "@/components/admin/icon";
import { buttonClasses } from "@/components/ui/button";

interface ChangeAddressModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentSubdomain: string;
  tenantId?: string;
  onConfirm: (newSubdomain: string) => void;
}

export function ChangeAddressModal({
  isOpen,
  onClose,
  currentSubdomain,
  tenantId,
  onConfirm,
}: ChangeAddressModalProps) {
  if (!isOpen) return null;

  return (
    <ChangeAddressDialogContent
      currentSubdomain={currentSubdomain}
      tenantId={tenantId}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}

function ChangeAddressDialogContent({
  currentSubdomain,
  tenantId,
  onClose,
  onConfirm,
}: Omit<ChangeAddressModalProps, "isOpen">) {
  const [subdomain, setSubdomain] = React.useState(currentSubdomain);
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const { requestClose, confirmation } = useDiscardChanges(subdomain.trim() !== currentSubdomain, onClose, isSubmitting);

  const handleConfirm = async () => {
    const cleaned = subdomain.trim().toLowerCase();

    // 1. Local validation against format rules and reserved subdomains (QA #11)
    const parsed = subdomainSchema.safeParse(cleaned);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid website address.");
      return;
    }

    // 2. Invoke and await the server action
    setIsSubmitting(true);
    setError(null);

    try {
      const res = await updateTenantSubdomainAction(cleaned, tenantId);
      if (!res.success) {
        setError(res.error || "Failed to update website address.");
        return;
      }

      // 3. Only transition to address-updated state after server action succeeds
      onConfirm(cleaned);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to update address.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
    <Modal open onClose={requestClose} labelledBy="change-address-title" unstyled className="w-[calc(100%-1rem)] max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-hairline overflow-visible text-ink">
        {/* Centered Yellow Warning Icon */}
        <div className="w-10 h-10 rounded-full bg-warn-bg text-warn-fg flex items-center justify-center mx-auto mb-3">
          <Icon name="alert" className="w-6 h-6" />
        </div>

        <div className="text-center mb-5">
          <h3
            id="change-address-title"
            className="text-base font-semibold text-ink"
          >
            Change your website address
          </h3>
          <p className="mt-1 text-xs text-subtle leading-relaxed">
            Change only your website name. The .fides.app suffix stays fixed.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-body mb-1.5">
              New Fides address
            </label>
            <div className="flex items-center rounded-xl border border-line overflow-hidden focus-within:ring-1 focus-within:ring-focus focus-within:border-burnt bg-mist">
              <input
                type="text"
                value={subdomain}
                onChange={(e) => {
                  setSubdomain(e.target.value.toLowerCase());
                  if (error) setError(null);
                }}
                placeholder="bellavita-studio"
                className="w-full px-3 py-2 bg-white text-xs text-ink focus:outline-none"
              />
              <span className="px-3 py-2 text-xs text-subtle font-medium bg-mist border-l border-hairline select-none">
                .fides.app
              </span>
            </div>
            {error && (
              <p className="mt-1 text-xs text-danger font-medium">{error}</p>
            )}
          </div>

          <div className="rounded-xl bg-warn-bg/80 border border-warn-bg/80 p-3.5 space-y-1">
            <span className="block text-xs font-semibold text-warn-fg">
              Update your shared links
            </span>
            <p className="text-xs text-warn-fg leading-relaxed">
              The old address may stop working. Your saved bookmarks, QR codes, and social links need to use the new URL.
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={requestClose}
            className={buttonClasses({ variant: "outline", size: "xs" })}
          >
            Close
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleConfirm}
            className={buttonClasses({ variant: "brand", size: "xs" })}
          >
            {isSubmitting ? "Updating…" : "Confirm address"}
          </button>
        </div>
      </Modal>
    {confirmation}
    </>
  );
}

interface AddressUpdatedModalProps {
  isOpen: boolean;
  onClose: () => void;
  subdomain: string;
}

export function AddressUpdatedModal({
  isOpen,
  onClose,
  subdomain,
}: AddressUpdatedModalProps) {
  if (!isOpen) return null;

  return (
    <Modal open onClose={onClose} labelledBy="address-updated-title" unstyled className="w-[calc(100%-1rem)] max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-hairline overflow-visible text-ink">
        <div className="mb-4">
          <h3
            id="address-updated-title"
            className="text-base font-semibold text-ink"
          >
            Website address updated
          </h3>
          <p className="mt-1 text-xs text-subtle leading-relaxed">
            Your new website address is ready. Remember to update your shared links and QR codes.
          </p>
        </div>

        <div className="mt-4 rounded-xl bg-mist/80 border border-hairline p-3.5 space-y-1.5">
          <span className="inline-block text-xs font-semibold text-success-deep bg-success/80 px-2 py-0.5 rounded-full">
            Address confirmed
          </span>
          <div className="font-mono text-xs font-semibold text-ink">
            {subdomain}.fides.app
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className={buttonClasses({ variant: "outline", size: "xs" })}
          >
            Close
          </button>
        </div>
      </Modal>
  );
}
