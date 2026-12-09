"use client";

import * as React from "react";
import { buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { CustomerNoteItem } from "@/types/customers";
import { formatDateTimeManila } from "./customer-formatters";

type CustomerNoteRowProps = {
  note: CustomerNoteItem;
  editing: boolean;
  draft: string;
  saving: boolean;
  onEdit: () => void;
  onDraftChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
  onDelete: () => void;
};

export function CustomerNoteRow({ note, editing, draft, saving, onEdit, onDraftChange, onSave, onCancel, onDelete }: CustomerNoteRowProps) {
  const inputId = `edit-note-${note.id}`;

  if (editing) {
    return (
      <div className="py-3.5">
        <label htmlFor={inputId} className="block text-xs font-semibold text-ink">
          Edit note
        </label>
        <textarea
          id={inputId}
          rows={3}
          maxLength={1000}
          value={draft}
          disabled={saving}
          onChange={(event) => onDraftChange(event.target.value)}
          className={cn(inputClasses(false, true), "mt-2")}
        />
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <button type="button" disabled={!draft.trim() || saving} onClick={onSave} className={buttonClasses({ variant: "brand", size: "xs" })}>
            {saving ? "Saving…" : "Save note"}
          </button>
          <button type="button" disabled={saving} onClick={onCancel} className={buttonClasses({ variant: "outline", size: "xs" })}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="py-3.5">
      <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-ink">{note.body}</p>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="text-xs text-glyph">
          {note.authorName} &middot; {formatDateTimeManila(note.createdAt)}
          {note.editedAt ? <span> &middot; Edited {formatDateTimeManila(note.editedAt)}</span> : null}
        </p>
        {note.canEdit || note.canDelete ? (
          <div className="flex items-center gap-3 text-xs font-semibold">
            {note.canEdit ? (
              <button type="button" onClick={onEdit} className="rounded-sm text-burnt hover:text-burnt-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                Edit
              </button>
            ) : null}
            {note.canDelete ? (
              <button type="button" onClick={onDelete} className="rounded-sm text-danger hover:text-danger-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                Delete
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
