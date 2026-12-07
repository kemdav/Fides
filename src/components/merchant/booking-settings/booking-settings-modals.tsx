"use client";

import * as React from "react";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { DiscardChangesDialog } from "@/components/ui/discard-changes-dialog";

interface BookingSettingsSavedModalProps {
  isOpen: boolean;
  timeZone: string;
  onClose: () => void;
}

export function BookingSettingsSavedModal({
  isOpen,
  timeZone,
  onClose,
}: BookingSettingsSavedModalProps) {
  if (!isOpen) return null;

  return (
    <Modal open onClose={onClose} labelledBy="booking-saved-title" closeOnBackdrop unstyled className="w-[calc(100%-1rem)] max-w-[400px] rounded-2xl bg-white px-7 py-8 text-center shadow-2xl overflow-visible text-ink">
        <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-full border-[3px] border-success text-success">
          <Icon name="check" weight="bold" className="size-7" />
        </div>

        <h2
          id="booking-saved-title"
          className="text-xl font-semibold text-ink"
        >
          Booking Settings Saved
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-subtle">
          Your booking rules are saved. Time-based rules use {timeZone}.
        </p>

        <div className="mt-6 flex justify-center">
          <Button variant="brand" onClick={onClose} className="min-w-[140px] rounded-lg">
            Done
          </Button>
        </div>
      </Modal>
  );
}

interface ConfirmDiscardModalProps {
  isOpen: boolean;
  variant: "discard" | "leave";
  onKeepEditing: () => void;
  onConfirmDiscard: () => void;
}

export function ConfirmDiscardModal({
  isOpen,
  variant,
  onKeepEditing,
  onConfirmDiscard,
}: ConfirmDiscardModalProps) {
  if (!isOpen) return null;

  const isLeave = variant === "leave";
  const title = isLeave ? "Leave Without Saving?" : "Discard Unsaved Changes?";
  const description = isLeave
    ? "You have unsaved booking settings. Leave this page and discard them, or stay to keep editing."
    : "Your unsaved booking settings will be lost. This cannot be undone. Your last saved settings will remain in effect.";

  return <DiscardChangesDialog title={title} description={description} closeOnBackdrop
    onKeepEditing={onKeepEditing} onDiscard={onConfirmDiscard} />;
}
