"use client";

import { useState } from "react";
import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { Surface } from "@/components/admin/primitives";
import { formatReviewDate, getDisplayedReviews } from "@/components/reviews/review-data";
import { ReviewStars } from "@/components/reviews/review-presentation";
import { useReviews } from "@/components/reviews/reviews-context";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { SearchField } from "@/components/ui/search-field";
import { SelectField } from "@/components/ui/select-field";
import { Switch } from "@/components/ui/switch";
import { useReorderDrag } from "@/lib/use-reorder-drag";
import { cn } from "@/lib/utils";
import { MAX_SELECTED_REVIEWS } from "@/lib/validations/review-display";
import type { ReviewDisplay } from "@/lib/validations/review-display";

const selectionOptions = [
  { value: "all", label: "All approved reviews" },
  { value: "selected", label: "Choose reviews" },
] as const;
const sortOptions = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "highest", label: "Highest rating first" },
  { value: "lowest", label: "Lowest rating first" },
] as const;
const layoutOptions = [
  { value: "grid", label: "Two-column grid" },
  { value: "list", label: "Single column" },
] as const;

export function CustomerReviewsSettings({ display, disabled, onChange }: {
  display: ReviewDisplay;
  disabled: boolean;
  onChange: (value: ReviewDisplay) => void;
}): JSX.Element | null {
  const store = useReviews();
  const [search, setSearch] = useState("");
  const approved = store?.reviews.filter(({ status }) => status === "approved") ?? [];
  const selected = getDisplayedReviews(approved, { ...display, selection: "selected" });
  const selectedIds = new Set(selected.map(({ appointmentId }) => appointmentId));
  const available = getDisplayedReviews(approved, { ...display, selection: "all" })
    .filter(({ appointmentId }) => !selectedIds.has(appointmentId));

  const query = search.trim().toLocaleLowerCase();
  const shownReviews = [...selected, ...available].filter(({ customer, comment }) =>
    customer.toLocaleLowerCase().includes(query) || comment.toLocaleLowerCase().includes(query),
  );
  const manualOrder = display.sort === "manual";

  function moveReview(id: string, targetId: string, before: boolean): void {
    const reviewIds = selected.map(({ appointmentId }) => appointmentId);
    if (id === targetId || !reviewIds.includes(id) || !reviewIds.includes(targetId)) return;
    reviewIds.splice(reviewIds.indexOf(id), 1);
    const targetIndex = reviewIds.indexOf(targetId);
    reviewIds.splice(targetIndex + (before ? 0 : 1), 0, id);
    onChange({
      ...display,
      reviewIds: [...reviewIds, ...display.reviewIds.filter((reviewId) => !selectedIds.has(reviewId))],
    });
  }

  const reorder = useReorderDrag<HTMLFieldSetElement>((id, { targetId, before }) => {
    if (!disabled) moveReview(id, targetId, before);
  });
  const {
    listRef,
    preview: dropPreview,
    draggedId,
    start,
    move,
    finish,
    cancel,
  } = reorder;

  if (!store) return null;

  return (
    <Surface className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">Customer Reviews</h2>
          <p className="mt-1 text-xs text-muted">Choose which approved reviews visitors see on your landing page.</p>
        </div>
        <Switch
          label="Show Customer Reviews"
          checked={display.visible}
          disabled={disabled}
          onChange={() => onChange({ ...display, visible: !display.visible })}
        />
      </div>

      {display.visible && (
        <>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="min-w-0 space-y-1">
              <label htmlFor="review-display-selection" className="block text-xs font-semibold text-ink">Reviews to display</label>
              <SelectField<ReviewDisplay["selection"]>
                id="review-display-selection"
                ariaLabel="Reviews to display"
                value={display.selection}
                options={selectionOptions}
                disabled={disabled}
                onChange={(selection) => onChange({ ...display, selection, sort: selection === "all" && display.sort === "manual" ? "newest" : display.sort })}
              />
            </div>
            <div className="min-w-0 space-y-1">
              <label htmlFor="review-display-sort" className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                Sort reviews
              </label>
              <SelectField<ReviewDisplay["sort"]>
                id="review-display-sort"
                ariaLabel="Review sort order"
                value={display.sort}
                options={display.selection === "selected" ? [...sortOptions, { value: "manual", label: "Custom order" }] : sortOptions}
                disabled={disabled}
                onChange={(sort) => onChange({ ...display, sort })}
              />
            </div>
            <div className="min-w-0 space-y-1">
              <label htmlFor="review-display-layout" className="block text-xs font-semibold text-ink">Card layout</label>
              <SelectField<ReviewDisplay["layout"]>
                id="review-display-layout"
                ariaLabel="Review card layout"
                value={display.layout}
                options={layoutOptions}
                disabled={disabled}
                onChange={(layout) => onChange({ ...display, layout })}
              />
            </div>
          </div>

          {display.selection === "selected" && (
            <fieldset ref={listRef} className="min-w-0 space-y-3 rounded-xl border border-hairline bg-mist/40 p-3 sm:p-4">
              <legend className="px-1 text-xs font-semibold text-ink">Choose approved reviews</legend>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p role="status" className="text-sm font-semibold text-ink">{selected.length} of {approved.length} selected</p>
                <Button
                  variant="outline"
                  size="xs"
                  className="bg-white"
                  disabled={disabled || display.reviewIds.length === 0}
                  onClick={() => onChange({ ...display, reviewIds: [] })}
                >
                  <Icon name="close" className="size-4" />
                  Clear selection
                </Button>
              </div>
              {approved.length > 0 ? (
                <SearchField
                  aria-label="Search approved reviews"
                  placeholder="Search name or review text"
                  className="sm:w-full"
                  value={search}
                  onChange={(event) => setSearch(event.currentTarget.value)}
                />
              ) : (
                <p className="text-sm text-muted">There are no approved reviews to choose from.</p>
              )}
              {approved.length > 0 && shownReviews.length === 0 && (
                <p className="text-sm text-muted">No reviews match your search.</p>
              )}
              {display.reviewIds.length >= MAX_SELECTED_REVIEWS && <p className="text-xs text-muted">You can select up to {MAX_SELECTED_REVIEWS} reviews.</p>}
              {manualOrder && <p id="review-order-hint" className="text-xs text-muted">Drag the handles to reorder selected reviews, or focus a handle and use the arrow keys.</p>}
              {shownReviews.map((review) => {
                const id = review.appointmentId;
                const checked = selectedIds.has(id);
                const position = selected.findIndex(({ appointmentId }) => appointmentId === id);
                const drop = dropPreview?.targetId === id ? dropPreview : null;
                return (
                  <div
                    key={id}
                    data-reorder-id={checked && manualOrder ? id : undefined}
                    className={cn(
                      "relative flex flex-wrap items-start gap-2 rounded-lg border p-3",
                      checked ? "border-burnt/40 bg-powder" : "border-hairline bg-white",
                      draggedId === id && "bg-mist",
                    )}
                  >
                    {drop && <span aria-hidden className={cn("pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-burnt", drop.before ? "top-0" : "bottom-0")} />}
                    <Checkbox
                      className="w-full flex-1 basis-44"
                      align="start"
                      checked={checked}
                      disabled={disabled || (!checked && display.reviewIds.length >= MAX_SELECTED_REVIEWS)}
                      onChange={(include) => onChange({
                        ...display,
                        reviewIds: include ? [...display.reviewIds, id] : display.reviewIds.filter((reviewId) => reviewId !== id),
                      })}
                      label={
                        <span className="min-w-0 wrap-anywhere">
                          <span className="block font-semibold text-ink">{review.customer}</span>
                          <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                            <ReviewStars rating={review.rating} />
                            <span>{formatReviewDate(review.reviewedAt)}</span>
                          </span>
                          {review.comment && <span className="mt-1 line-clamp-2 text-xs leading-5 text-muted">{review.comment}</span>}
                        </span>
                      }
                    />
                    {checked && manualOrder && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className={cn("w-8 shrink-0 touch-none select-none p-0 text-glyph max-md:w-11", draggedId === id ? "!cursor-grabbing" : "!cursor-grab")}
                        aria-label={`Reorder ${review.customer}`}
                        aria-describedby="review-order-hint"
                        aria-keyshortcuts="ArrowUp ArrowDown"
                        aria-disabled={disabled || selected.length < 2}
                        title="Drag to reorder"
                        onPointerDown={(event) => {
                          if (!disabled && selected.length > 1) start(event, id);
                        }}
                        onPointerMove={move}
                        onPointerUp={finish}
                        onLostPointerCapture={cancel}
                        onKeyDown={(event) => {
                          if (event.key === "Escape" && draggedId) {
                            event.preventDefault();
                            cancel();
                          }
                          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                          event.preventDefault();
                          const neighbor = selected[position + (event.key === "ArrowUp" ? -1 : 1)];
                          if (!disabled && !draggedId && neighbor) {
                            moveReview(id, neighbor.appointmentId, event.key === "ArrowUp");
                          }
                        }}
                      >
                        <Icon name="sort" className="size-4" />
                      </Button>
                    )}
                  </div>
                );
              })}
            </fieldset>
          )}
        </>
      )}
    </Surface>
  );
}
