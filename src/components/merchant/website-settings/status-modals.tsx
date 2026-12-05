"use client";

import * as React from "react";
import { Modal } from "@/components/ui/modal";
import { DiscardChangesDialog } from "@/components/ui/discard-changes-dialog";
import { Icon } from "@/components/admin/icon";
import { buttonClasses } from "@/components/ui/button";
import type { VisibilityTransition } from "./types";

interface ShareWebsiteModalProps {
  isOpen: boolean;
  onClose: () => void;
  url: string;
}

export function ShareWebsiteModal({
  isOpen,
  onClose,
  url,
}: ShareWebsiteModalProps) {
  if (!isOpen) return null;

  return (
    <Modal open onClose={onClose} labelledBy="share-website-title" unstyled className="w-[calc(100%-1rem)] max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-hairline overflow-visible text-ink">
        <div className="mb-4">
          <h3
            id="share-website-title"
            className="text-base font-semibold text-ink"
          >
            Share your website
          </h3>
          <p className="mt-1 text-xs text-subtle leading-relaxed">
            Use this website address in your social media bio, messages, and promotional materials.
          </p>
        </div>

        <div className="mt-4 rounded-xl bg-mist/80 border border-hairline p-3.5 space-y-1.5">
          <span className="inline-block text-xs font-semibold bg-wash text-success-deep px-2 py-0.5 rounded-full">
            Website link
          </span>
          <div className="wrap-anywhere font-mono text-xs font-semibold text-ink">
            {url}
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

interface PublishReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPublish: () => void | Promise<void>;
  siteAddress: string;
  visibilityTransition?: VisibilityTransition;
  targetPublished?: boolean;
  isPublishing?: boolean;
  errorMessage?: string | null;
}

export function PublishReviewModal({
  isOpen,
  onClose,
  onPublish,
  siteAddress,
  visibilityTransition = "unchanged",
  targetPublished = true,
  isPublishing,
  errorMessage,
}: PublishReviewModalProps) {
  if (!isOpen) return null;

  const isGoingOffline = visibilityTransition === "going-offline";
  const isGoingOnline = visibilityTransition === "going-online";

  const title = isGoingOffline
    ? "Take website offline?"
    : isGoingOnline
      ? "Publish and go live?"
      : targetPublished
        ? "Publish website changes?"
        : "Save offline updates?";

  const confirmLabel = isPublishing
    ? "Publishing…"
    : isGoingOffline
      ? "Take website offline"
      : isGoingOnline
        ? "Publish & go live"
        : "Publish changes";

  return (
    <Modal open onClose={onClose} labelledBy="publish-review-title" unstyled className="w-[calc(100%-1rem)] max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-hairline overflow-visible text-ink">
        {/* Centered Status Icon */}
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-3 ${
            isGoingOffline
              ? "bg-warn-bg text-warn-fg"
              : isGoingOnline
                ? "bg-wash text-success"
                : "bg-info-bg text-info"
          }`}
        >
          <Icon
            name={isGoingOnline ? "check" : "alert"}
            weight={isGoingOnline ? "bold" : undefined}
            className={isGoingOnline ? "w-6 h-6 stroke-3" : "w-6 h-6"}
          />
        </div>

        <div className="text-center mb-4">
          <h3
            id="publish-review-title"
            className="text-base font-semibold text-ink"
          >
            {title}
          </h3>
          <p className="mt-1 text-xs text-subtle leading-relaxed">
            {isGoingOffline ? (
              <>
                Publishing these changes will take{" "}
                <span className="wrap-anywhere font-medium text-ink">{siteAddress}</span>{" "}
                offline. Customers will no longer be able to view your
                storefront or book appointments online until you turn public
                access back on.
              </>
            ) : isGoingOnline ? (
              <>
                Publishing these changes will make{" "}
                <span className="wrap-anywhere font-medium text-ink">{siteAddress}</span>{" "}
                live and accessible so customers can browse services and book
                online.
              </>
            ) : targetPublished ? (
              <>
                Publish your saved website settings to{" "}
                <span className="wrap-anywhere font-medium text-ink">{siteAddress}</span>.
                Review your details before updating what customers see.
              </>
            ) : (
              <>
                Save your pending updates for{" "}
                <span className="wrap-anywhere font-medium text-ink">{siteAddress}</span>.
                Your storefront will remain offline and hidden from customers.
              </>
            )}
          </p>
        </div>

        <div
          className={`rounded-xl border p-3.5 space-y-2.5 ${
            isGoingOffline
              ? "border-warn-fg/25 bg-warn-bg/60"
              : "border-hairline bg-mist/70"
          }`}
        >
          <h4
            className={`text-xs font-bold uppercase tracking-wider ${
              isGoingOffline ? "text-warn-fg" : "text-glyph"
            }`}
          >
            {isGoingOffline ? "WHAT HAPPENS WHEN PUBLISHED" : "YOUR WEBSITE UPDATES"}
          </h4>
          {isGoingOffline ? (
            <ul className="space-y-1.5 text-xs text-ink font-medium">
              <li className="flex items-start gap-2">
                <Icon name="alert" className="w-3.5 h-3.5 text-warn-fg shrink-0 mt-0.5" />
                <span>Public storefront and online booking portal will be hidden</span>
              </li>
              <li className="flex items-start gap-2">
                <Icon name="check" weight="bold" className="w-3.5 h-3.5 text-success shrink-0 mt-0.5 stroke-3" />
                <span>Pending branding, content, and SEO edits will be saved</span>
              </li>
            </ul>
          ) : (
            <ul className="space-y-1.5 text-xs text-ink font-medium">
              {isGoingOnline && (
                <li className="flex items-center gap-2">
                  <Icon name="check" weight="bold" className="w-3.5 h-3.5 text-success shrink-0 stroke-3" />
                  <span>Public storefront and online booking enabled</span>
                </li>
              )}
              <li className="flex items-center gap-2">
                <Icon name="check" weight="bold" className="w-3.5 h-3.5 text-success shrink-0 stroke-3" />
                <span>Branding and homepage content</span>
              </li>
              <li className="flex items-center gap-2">
                <Icon name="check" weight="bold" className="w-3.5 h-3.5 text-success shrink-0 stroke-3" />
                <span>Public business and contact information</span>
              </li>
              <li className="flex items-center gap-2">
                <Icon name="check" weight="bold" className="w-3.5 h-3.5 text-success shrink-0 stroke-3" />
                <span>Search listing and social sharing previews</span>
              </li>
            </ul>
          )}
        </div>

        {errorMessage && (
          <div className="mt-3 p-2.5 rounded-xl bg-danger-bg border border-danger/30 text-danger-dark text-xs text-center font-medium">
            {errorMessage}
          </div>
        )}

        <p className="mt-3 text-xs text-glyph text-center">
          Existing appointments, services, and customer accounts are unaffected.
        </p>

        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className={buttonClasses({ variant: "outline", size: "xs" })}
          >
            Keep editing
          </button>
          <button
            type="button"
            disabled={isPublishing}
            onClick={() => onPublish()}
            className={buttonClasses({
              variant: isGoingOffline ? "danger" : "brand",
              size: "xs",
            })}
          >
            {confirmLabel}
          </button>
        </div>
      </Modal>
  );
}

interface PublishedModalProps {
  isOpen: boolean;
  onClose: () => void;
  siteAddress: string;
  isPublished?: boolean;
}

export function PublishedModal({
  isOpen,
  onClose,
  siteAddress,
  isPublished = true,
}: PublishedModalProps) {
  if (!isOpen) return null;


  return (
    <Modal open onClose={onClose} labelledBy="published-modal-title" unstyled className="w-[calc(100%-1rem)] max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-hairline text-center overflow-visible text-ink">
        {/* Centered Status Checkmark Icon */}
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-3 ${
            isPublished
              ? "bg-success/15 text-success"
              : "bg-warn-bg text-warn-fg"
          }`}
        >
          <Icon name="check" weight="bold" className="w-6 h-6 stroke-3" />
        </div>

        <h3
          id="published-modal-title"
          className="text-base font-semibold text-ink"
        >
          {isPublished ? "Your website is up to date" : "Your website is now offline"}
        </h3>
        <p className="mt-1 text-xs text-subtle leading-relaxed">
          {isPublished
            ? "Your latest website settings have been published. Customers can now see your updates."
            : "Your changes are saved and your storefront is hidden from visitors until you turn public access back on."}
        </p>

        <div className="mt-4 rounded-xl bg-mist/80 border border-hairline p-3.5 space-y-1.5">
          <span
            className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full ${
              isPublished
                ? "bg-wash text-success-deep"
                : "text-ink bg-hairline"
            }`}
          >
            {isPublished ? "Website published" : "Website offline"}
          </span>
          <div className="wrap-anywhere font-mono text-xs font-semibold text-ink">
            {siteAddress}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {isPublished && (
            <a href={siteAddress} target="_blank" rel="noopener noreferrer"
              className={buttonClasses({ variant: "outline", size: "xs" })}>
              Visit website
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className={buttonClasses({ variant: "brand", size: "xs" })}
          >
            Close
          </button>
        </div>
      </Modal>
  );
}

interface DraftSavedModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function DraftSavedModal({ isOpen, onClose }: DraftSavedModalProps) {
  if (!isOpen) return null;

  return (
    <Modal open onClose={onClose} labelledBy="draft-saved-title" unstyled className="w-[calc(100%-1rem)] max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-hairline text-center overflow-visible text-ink">
        {/* Centered Green Checkmark Icon */}
        <div className="w-10 h-10 rounded-full bg-success/15 text-success flex items-center justify-center mx-auto mb-3">
          <Icon name="check" weight="bold" className="w-6 h-6 stroke-3" />
        </div>

        <h3
          id="draft-saved-title"
          className="text-base font-semibold text-ink"
        >
          Draft saved
        </h3>
        <p className="mt-1 text-xs text-subtle leading-relaxed">
          Your settings have been saved as a draft. Your published website remains unchanged.
        </p>

        <div className="mt-4 rounded-xl bg-mist/80 border border-hairline p-3.5 space-y-1 text-left">
          <span className="block text-xs font-semibold text-ink">
            Ready when you are
          </span>
          <p className="text-xs text-subtle leading-relaxed">
            Return to any settings tab to review your updates before publishing.
          </p>
        </div>

        <div className="mt-6 flex items-center justify-center">
          <button
            type="button"
            onClick={onClose}
            className={buttonClasses({ variant: "brand", size: "xs" })}
          >
            Close
          </button>
        </div>
      </Modal>
  );
}

interface DiscardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDiscard: () => void;
}

export function DiscardModal({
  isOpen,
  onClose,
  onDiscard,
}: DiscardModalProps) {
  if (!isOpen) return null;

  return (
    <DiscardChangesDialog title="Discard unpublished changes?"
      description="This returns you to the saved settings. Your currently published website is unaffected."
      onKeepEditing={onClose} onDiscard={() => {
        onDiscard();
        onClose();
      }} />
  );
}
