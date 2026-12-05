"use client";

import { useId, useState } from "react";
import { Icon } from "@/components/admin/icon";
import { Button } from "./button";
import { Modal } from "./modal";

export function DiscardChangesDialog({
  onKeepEditing, onDiscard, title = "Discard unsaved changes?",
  description = "Your changes will be lost if you leave this editor.", closeOnBackdrop = false,
}: {
  onKeepEditing: () => void;
  onDiscard: () => void;
  title?: string;
  description?: string;
  closeOnBackdrop?: boolean;
}): React.JSX.Element {
  const titleId = useId();
  return (
    <Modal open onClose={onKeepEditing} closeOnBackdrop={closeOnBackdrop} unstyled labelledBy={titleId}
      className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[400px] overflow-y-auto rounded-2xl border border-hairline bg-white px-7 py-8 text-center text-ink shadow-sheet">
      <Icon name="alert" className="mx-auto mb-4 size-12 text-danger" />
      <h2 id={titleId} className="text-xl font-semibold">{title}</h2>
      <p className="mt-2.5 text-sm leading-relaxed text-muted">{description}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button variant="secondary" onClick={onKeepEditing} autoFocus>Keep editing</Button>
        <Button variant="danger" onClick={onDiscard}>Discard changes</Button>
      </div>
    </Modal>
  );
}

export function useDiscardChanges(dirty: boolean, onClose: () => void, busy = false): {
  requestClose: () => void;
  requestDiscard: () => void;
  confirmation: React.JSX.Element | null;
} {
  const [confirming, setConfirming] = useState(false);
  return {
    requestClose: () => {
      if (busy) return;
      if (dirty) setConfirming(true);
      else onClose();
    },
    requestDiscard: () => {
      if (!busy) setConfirming(true);
    },
    confirmation: confirming ? <DiscardChangesDialog onKeepEditing={() => setConfirming(false)} onDiscard={() => {
      setConfirming(false);
      onClose();
    }} /> : null,
  };
}

export function hasSelectionChanged<T>(current: readonly T[], initial: readonly T[]): boolean {
  return current.length !== initial.length || current.some((item) => !initial.includes(item));
}
