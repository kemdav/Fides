"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { getBrandBadgeStyle } from "@/lib/brand-colors";
import { cn } from "@/lib/utils";
import {
  deriveBrandInitials,
  MAX_BRAND_INITIALS_LENGTH,
  normalizeBrandInitials,
} from "./types";

interface BrandInitialsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentInitials: string;
  businessName: string;
  mainColor: string;
  accentColor: string;
  typography: string;
  hasUploadedLogo?: boolean;
  onSave: (initials: string) => void;
}

export function BrandInitialsModal({
  isOpen,
  onClose,
  ...props
}: BrandInitialsModalProps): React.JSX.Element | null {
  if (!isOpen) return null;

  return <BrandInitialsDialogContent onClose={onClose} {...props} />;
}

function BrandInitialsDialogContent({
  onClose,
  currentInitials,
  businessName,
  mainColor,
  accentColor,
  typography,
  hasUploadedLogo = false,
  onSave,
}: Omit<BrandInitialsModalProps, "isOpen">): React.JSX.Element {
  const derivedDefault = React.useMemo(
    () => deriveBrandInitials(businessName),
    [businessName],
  );
  const [draft, setDraft] = React.useState(
    () => normalizeBrandInitials(currentInitials) || derivedDefault,
  );
  const titleId = React.useId();
  const inputId = React.useId();
  const helpId = React.useId();

  const cleaned = normalizeBrandInitials(draft);
  const isValid = cleaned.length >= 1 && cleaned.length <= MAX_BRAND_INITIALS_LENGTH;
  const badgeStyle = React.useMemo(
    () => getBrandBadgeStyle(mainColor, accentColor, typography),
    [accentColor, mainColor, typography],
  );

  return (
    <Modal
      open
      onClose={onClose}
      labelledBy={titleId}
      unstyled
      className="w-[calc(100%-1rem)] max-w-sm rounded-2xl border border-hairline bg-white p-6 text-ink shadow-2xl overflow-visible"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!isValid) return;
          onSave(cleaned);
          onClose();
        }}
      >
        <div className="mb-4">
          <h3 id={titleId} className="text-base font-semibold text-ink">
            Custom brand initials
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Customize the 1–3 character badge shown in your brand identity card when no logo image is active.
          </p>
        </div>

        {/* Live badge preview */}
        <div className="mb-4 flex items-center gap-3.5 rounded-xl border border-hairline bg-mist/70 p-3.5">
          <div
            aria-hidden="true"
            style={badgeStyle}
            className="flex size-16 shrink-0 items-center justify-center rounded-xl border border-black/10 font-display text-2xl font-bold tracking-tight shadow-sm"
          >
            {cleaned || derivedDefault}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">
              {businessName.trim() || "Your business"}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              Font: {typography}
            </p>
            {hasUploadedLogo && (
              <p className="mt-1 text-xs text-subtle">
                Remove your uploaded logo to display initials instead.
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor={inputId}
            className="mb-1.5 block text-xs font-semibold text-ink"
          >
            Brand initials
          </label>
          <input
            id={inputId}
            type="text"
            value={draft}
            onChange={(event) =>
              setDraft(normalizeBrandInitials(event.currentTarget.value))
            }
            maxLength={MAX_BRAND_INITIALS_LENGTH}
            placeholder={derivedDefault}
            aria-invalid={!isValid}
            aria-describedby={helpId}
            autoComplete="off"
            spellCheck={false}
            autoFocus
            className={cn(
              inputClasses(!isValid),
              "text-center font-display text-lg tracking-widest uppercase",
            )}
          />
          <p id={helpId} className="mt-1.5 text-xs text-muted">
            Enter 1–3 uppercase letters (default: {derivedDefault}).
          </p>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2 border-t border-mist pt-4">
          <Button type="button" variant="secondary" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="brand" size="md" disabled={!isValid}>
            Save initials
          </Button>
        </div>
      </form>
    </Modal>
  );
}
