"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import type { PointerEvent } from "react";
import { changeServiceCategoryAction } from "@/app/actions/services";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { useDiscardChanges } from "@/components/ui/discard-changes-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import type { CategoryMutation } from "@/features/services/schema";
import type { ServiceCategoryDTO } from "@/types/services";
import { CatalogDialog, catalogDialogBodyClass, catalogDialogErrorClass, catalogDialogFooterClass } from "./catalog-dialog";
import { DeleteModal } from "./confirmation-modals";
import { useReorderDrag } from "@/lib/use-reorder-drag";

const viewportInset = 16;

function clampOffset(offset: number, start: number, end: number, viewport: number): number {
  const min = Math.min(0, viewportInset - start);
  const max = Math.max(0, viewport - viewportInset - end);
  return Math.min(Math.max(offset, min), max);
}

export function CategoryManager({ tenantId, categories, onClose }: {
  tenantId: string;
  categories: ServiceCategoryDTO[];
  onClose: () => void;
}): React.JSX.Element {
  const reorderHintId = useId();
  const renameHintId = useId();
  const handleRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointerId: number; x: number; y: number; bounds: DOMRect } | null>(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [changingCategory, startTransition] = useTransition();
  const [savingChanges, startSaveTransition] = useTransition();
  const pending = changingCategory || savingChanges;
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [draftNames, setDraftNames] = useState(() => new Map<string, string>());
  const [draftDeletions, setDraftDeletions] = useState(() => new Set<string>());
  const [deleting, setDeleting] = useState<ServiceCategoryDTO | null>(null);
  const deleteTrigger = useRef<HTMLButtonElement | null>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [draftOrder, setDraftOrder] = useState<string[]>([]);
  const remaining = categories.filter(({ id }) => !draftDeletions.has(id));
  const savedActive = remaining.filter((category) => category.active);
  const draftRanks = new Map(draftOrder.map((id, index) => [id, index]));
  const active = savedActive.toSorted((a, b) =>
    (draftRanks.get(a.id) ?? draftOrder.length) - (draftRanks.get(b.id) ?? draftOrder.length))
    .map((category) => ({ ...category, name: draftNames.get(category.id) ?? category.name }));
  const archived = remaining.filter((category) => !category.active);
  const orderChanged = active.some(({ id }, index) => id !== savedActive[index]?.id);
  const renames = remaining.flatMap(({ id, name }) => {
    const next = editing?.id === id ? editing.name.trim() : draftNames.get(id);
    return next !== undefined && next !== name ? [{ id, name: next }] : [];
  });
  const canSave = orderChanged || renames.length > 0 || draftDeletions.size > 0;
  const dirty = canSave || remaining.some(({ id, name }) => draftNames.has(id) && draftNames.get(id) !== name);

  function moveCategory(id: string, targetId: string, before: boolean): void {
    if (pending || id === targetId) return;
    const ids = active.map((category) => category.id).filter((categoryId) => categoryId !== id);
    const targetIndex = ids.indexOf(targetId);
    if (targetIndex < 0) return;
    ids.splice(targetIndex + (before ? 0 : 1), 0, id);
    setDraftOrder(ids);
    setError(null);
  }

  useEffect(() => {
    function resetPosition(): void {
      drag.current = null;
      setDragging(false);
      setPosition({ x: 0, y: 0 });
    }
    const dialog = handleRef.current?.closest("dialog");
    const resizeObserver = new ResizeObserver(resetPosition);
    if (dialog) resizeObserver.observe(dialog);
    window.addEventListener("resize", resetPosition);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", resetPosition);
    };
  }, []);

  function startDrag(event: PointerEvent<HTMLDivElement>): void {
    if (!event.isPrimary || event.button !== 0) return;
    const dialog = handleRef.current?.closest("dialog");
    if (!dialog) return;
    const rect = dialog.getBoundingClientRect();
    drag.current = {
      pointerId: event.pointerId,
      x: event.clientX - position.x,
      y: event.clientY - position.y,
      bounds: new DOMRect(rect.x - position.x, rect.y - position.y, rect.width, rect.height),
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function moveDialog(event: PointerEvent<HTMLDivElement>): void {
    const current = drag.current;
    if (current?.pointerId !== event.pointerId) return;
    const { bounds, x, y } = current;
    setPosition({
      x: clampOffset(event.clientX - x, bounds.left, bounds.right, document.documentElement.clientWidth),
      y: clampOffset(event.clientY - y, bounds.top, bounds.bottom, document.documentElement.clientHeight),
    });
  }

  function stopDrag(event: PointerEvent<HTMLDivElement>): void {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  }

  function dismiss(): void {
    // close the native dialog before unmounting so it restores focus to the trigger
    handleRef.current?.closest("dialog")?.close();
    onClose();
  }

  const { requestClose, requestDiscard, confirmation } = useDiscardChanges(dirty, dismiss, pending);
  const { listRef, scrollRef, ...reorder } = useReorderDrag<HTMLOListElement>((id, { targetId, before }) => moveCategory(id, targetId, before));

  function change(input: CategoryMutation): void {
    setError(null);
    const transition = input.operation === "saveChanges" ? startSaveTransition : startTransition;
    transition(async () => {
      try {
        const result = await changeServiceCategoryAction(input);
        if (!result.ok) {
          setError(result.error);
          scrollRef.current?.scrollTo({ top: 0 });
          return;
        }
        if (input.operation === "saveChanges") dismiss();
        if (input.operation === "create") setName("");
      } catch {
        setError("Could not save the category. Try again.");
        scrollRef.current?.scrollTo({ top: 0 });
      }
    });
  }

  function stageName(row: HTMLElement | null): void {
    if (pending || !editing) return;
    const trimmedName = editing.name.trim();
    if (!trimmedName) {
      setError("Enter a category name.");
      return;
    }
    setDraftNames((current) => new Map(current).set(editing.id, trimmedName));
    closeEditor(row);
  }

  function closeEditor(row: HTMLElement | null): void {
    setEditing(null);
    setError(null);
    focusRename(row);
  }

  function saveChanges(): void {
    if (renames.some(({ name }) => !name)) {
      setError("Enter a category name.");
      scrollRef.current?.scrollTo({ top: 0 });
      return;
    }
    change({
      tenantId,
      operation: "saveChanges",
      deletedIds: [...draftDeletions],
      renames,
      categoryIds: orderChanged ? active.map(({ id }) => id) : undefined,
    });
  }

  function stageDeletion(category: ServiceCategoryDTO): void {
    setDraftDeletions((current) => new Set(current).add(category.id));
    setDeleting(null);
    setError(null);
    requestAnimationFrame(() => saveButton.current?.focus());
  }

  function focusRename(row: HTMLElement | null): void {
    requestAnimationFrame(() => row?.querySelector<HTMLButtonElement>("[data-category-rename]")?.focus());
  }

  function deleteButton(category: ServiceCategoryDTO): React.JSX.Element {
    return (
      <Button variant="ghost" size="sm" className="w-8 shrink-0 p-0 text-danger hover:bg-danger-bg max-md:w-11"
        aria-label={`Delete ${category.name}`} aria-haspopup="dialog" title="Delete category" disabled={pending}
        onClick={(event) => {
          deleteTrigger.current = event.currentTarget;
          setError(null);
          setDeleting(category);
        }}>
        <Icon name="trash" className="size-4" />
      </Button>
    );
  }

  return (
    <>
      <CatalogDialog title="Manage categories" description="Organize how services are grouped in your catalog."
        onClose={requestClose} busy={pending} ref={handleRef} style={{ translate: `${position.x}px ${position.y}px` }}
        headerProps={{
          onPointerDown: startDrag, onPointerMove: moveDialog, onLostPointerCapture: stopDrag,
          className: `touch-none select-none ${dragging ? "cursor-grabbing" : "cursor-grab"}`,
        }}>
        <div ref={scrollRef} className={catalogDialogBodyClass} aria-busy={pending}>
          {error && !deleting && <p role="alert" className={catalogDialogErrorClass}>{error}</p>}
          <form className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-end" onSubmit={(event) => {
            event.preventDefault();
            change({ tenantId, operation: "create", name });
          }}>
            <label className="min-w-0 flex-1 text-sm font-semibold text-ink">
              New category
              <input required maxLength={80} placeholder="e.g. Hair care" value={name} onChange={(event) => setName(event.target.value)}
                disabled={pending} className={inputClasses() + " mt-1"} />
            </label>
            <Button type="submit" variant="brand" size="form" disabled={pending || !name.trim()}>Add category</Button>
          </form>
          {active.length === 0 && <EmptyState compact title="No active categories" description="Add a category to organize your services." />}
          {active.length > 0 && (
            <section aria-label="Active categories">
              <h3 className="text-sm font-semibold text-ink">Active categories</h3>
              <p id={reorderHintId} className="mb-2 mt-1 text-xs text-muted">
                Drag the handles to reorder. Select Save changes to apply your edits.
              </p>
              <p id={renameHintId} className="sr-only">Select the check button or press Enter to keep this draft name. Select the X or press Escape to cancel this edit.</p>
              <ol ref={listRef} className="divide-y divide-hairline rounded-xl border border-hairline">
                {active.map((category, index) => {
                  const target = { tenantId, id: category.id };
                  const drop = reorder.preview?.targetId === category.id ? reorder.preview : null;
                  return (
                    <li key={category.id} data-reorder-id={category.id}
                      className={`relative px-2 py-2 sm:px-3 ${reorder.draggedId === category.id ? "bg-mist" : ""}`}>
                      {drop && <span aria-hidden className={`pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-burnt ${drop.before ? "top-0" : "bottom-0"}`} />}
                      <div className="flex items-center gap-1 sm:gap-2">
                        <Button variant="ghost" size="sm"
                          className={`w-8 shrink-0 touch-none select-none p-0 text-glyph max-md:w-11 ${reorder.draggedId === category.id ? "!cursor-grabbing" : "!cursor-grab"}`}
                          aria-label={`Reorder ${category.name}`} aria-describedby={reorderHintId}
                          aria-keyshortcuts="ArrowUp ArrowDown" aria-disabled={pending || active.length < 2}
                          title="Drag to reorder"
                          onPointerDown={(event) => { if (!pending && active.length > 1) reorder.start(event, category.id); }}
                          onPointerMove={reorder.move} onPointerUp={reorder.finish} onLostPointerCapture={reorder.cancel}
                          onKeyDown={(event) => {
                            if (event.key === "Escape" && reorder.draggedId) {
                              event.preventDefault();
                              reorder.cancel();
                            }
                            if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                            event.preventDefault();
                            const before = event.key === "ArrowUp";
                            const neighbor = active[index + (before ? -1 : 1)];
                            if (!pending && !reorder.draggedId && neighbor) {
                              moveCategory(category.id, neighbor.id, before);
                            }
                          }}>
                          <span aria-hidden className="grid grid-cols-2 gap-0.5">
                            {["top-left", "top-right", "middle-left", "middle-right", "bottom-left", "bottom-right"].map((dot) => (
                              <span key={dot} className="size-0.5 rounded-full bg-current" />
                            ))}
                          </span>
                        </Button>
                        {editing?.id === category.id ? (
                          <form className="relative min-w-0 flex-1"
                            onSubmit={(event) => {
                              event.preventDefault();
                              stageName(event.currentTarget.closest("li"));
                            }}
                            onKeyDown={(event) => {
                              if (event.key !== "Escape" || pending) return;
                              event.preventDefault();
                              event.stopPropagation();
                              closeEditor(event.currentTarget.closest("li"));
                            }}>
                            <input name="name" aria-label={`Rename ${category.name}`} aria-describedby={renameHintId}
                              value={editing.name} maxLength={80} autoFocus readOnly={pending}
                              aria-invalid={Boolean(error)}
                              className={`${inputClasses(Boolean(error), false, true)} h-11 pl-2 pr-24 text-sm`}
                              onChange={(event) => setEditing({ id: category.id, name: event.target.value })}
                              onFocus={(event) => event.currentTarget.select()} />
                            <div className="absolute inset-y-0 right-0 flex">
                              <Button variant="ghost" size="sm" className="h-full w-11 p-0 text-glyph hover:bg-transparent!" disabled={pending}
                                aria-label="Cancel category name edit"
                                onClick={(event) => closeEditor(event.currentTarget.closest("li"))}>
                                <Icon name="close" className="size-4" />
                              </Button>
                              <Button type="submit" variant="ghost" size="sm" disabled={pending}
                                className="h-full w-11 rounded-l-none p-0 text-burnt hover:bg-transparent!"
                                aria-label="Keep draft category name">
                                <Icon name="check" className="size-4" />
                              </Button>
                            </div>
                          </form>
                        ) : (
                          <span className="min-w-0 flex-1 [overflow-wrap:anywhere] text-sm font-semibold text-ink">{category.name}</span>
                        )}
                        <div className={editing?.id === category.id ? "hidden" : "flex shrink-0 items-center gap-1"}>
                          <Button variant="ghost" size="sm" className="px-2" disabled={pending || editing !== null}
                            data-category-rename aria-label={`Rename ${category.name}`}
                            onClick={() => { setError(null); setEditing({ id: category.id, name: category.name }); }}>Rename</Button>
                          <Button variant="outline" size="sm" className="border-hairline px-2" disabled={pending} aria-label={`Archive ${category.name}`}
                            onClick={() => change({ ...target, operation: "archive" })}>Archive</Button>
                          {deleteButton(category)}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}
          {archived.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-ink">Archived categories</h3>
              <ul className="divide-y divide-hairline rounded-xl border border-hairline">
                {archived.map((category) => (
                  <li key={category.id} className="flex items-center gap-2 px-2 py-2 sm:px-3">
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere] text-sm text-muted">{category.name}</span>
                    <Button variant="outline" size="sm" className="border-hairline px-2" disabled={pending} aria-label={`Restore ${category.name}`}
                      onClick={() => change({ tenantId, id: category.id, operation: "restore" })}>Restore</Button>
                    {deleteButton(category)}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <footer className={catalogDialogFooterClass}>
          <Button variant="secondary" size="form" disabled={pending} onClick={requestDiscard}>Cancel</Button>
          <Button ref={saveButton} variant="brand" size="form" disabled={pending || !canSave}
            onClick={saveChanges}>
            {savingChanges ? "Saving…" : "Save changes"}
          </Button>
        </footer>
      </CatalogDialog>
      {confirmation}
      {deleting && (
        <DeleteModal isOpen title={deleting.name} itemType="category" isLoading={pending}
          onClose={() => {
            if (pending) return;
            setDeleting(null);
            setError(null);
            requestAnimationFrame(() => deleteTrigger.current?.focus());
          }}
          onConfirm={() => stageDeletion(deleting)} />
      )}
    </>
  );
}
