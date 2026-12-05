"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import type { PointerEvent } from "react";
import { changeServiceCategoryAction } from "@/app/actions/services";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import type { CategoryMutation } from "@/features/services/schema";
import type { ServiceCategoryDTO } from "@/types/services";
import { useCategoryDrag } from "./use-category-drag";

const viewportInset = 16;

function clampOffset(offset: number, start: number, end: number, viewport: number): number {
  return Math.min(Math.max(offset, viewportInset - start), viewport - viewportInset - end);
}

export function CategoryManager({ tenantId, categories, onClose }: {
  tenantId: string;
  categories: ServiceCategoryDTO[];
  onClose: () => void;
}): React.JSX.Element {
  const titleId = useId();
  const reorderHintId = useId();
  const handleRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointerId: number; x: number; y: number; bounds: DOMRect } | null>(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ error: boolean; message: string } | null>(null);
  const active = categories.filter((category) => category.active);
  const archived = categories.filter((category) => !category.active);
  const reorder = useCategoryDrag((id, { targetId, before }) => {
    const from = active.findIndex((category) => category.id === id);
    const to = active.findIndex((category) => category.id === targetId);
    if (pending || from < 0 || to < 0 || from === to + (before ? -1 : 1)) return;
    change({ tenantId, id, operation: "move", targetId, before }, "Category order saved.");
  });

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
    if (pending) return;
    // close the native dialog before unmounting so it restores focus to the trigger
    handleRef.current?.closest("dialog")?.close();
    onClose();
  }

  function change(input: CategoryMutation, message: string): void {
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await changeServiceCategoryAction(input);
        setFeedback({ error: !result.ok, message: result.ok ? message : result.error });
        if (result.ok) {
          if (input.operation === "create") setName("");
          if (input.operation === "rename") setEditing(null);
        }
      } catch {
        setFeedback({ error: true, message: "Could not save the category. Try again." });
      }
    });
  }

  return (
    <Modal open labelledBy={titleId} onClose={dismiss}
      className="w-[min(36rem,calc(100vw-2rem))] overflow-hidden rounded-2xl p-0"
      style={{ translate: `${position.x}px ${position.y}px` }}>
      <div className="flex max-h-[calc(100dvh-5rem-2px)] flex-col">
        <header className="flex shrink-0 items-start gap-2 border-b border-hairline bg-powder pr-3 sm:pr-4">
          <div ref={handleRef} onPointerDown={startDrag} onPointerMove={moveDialog}
            onLostPointerCapture={stopDrag}
            className={`min-w-0 flex-1 touch-none select-none px-4 py-4 sm:px-6 ${dragging ? "cursor-grabbing" : "cursor-grab"}`}>
            <h2 id={titleId} className="text-lg font-semibold text-ink">Manage categories</h2>
            <p className="mt-1 text-sm text-muted">Organize how services are grouped in your catalog.</p>
          </div>
          <Button variant="ghost" size="md" className="mt-2.5 size-11 shrink-0 p-0"
            aria-label="Close manage categories" disabled={pending} onClick={dismiss}>
            <Icon name="close" className="size-5" />
          </Button>
        </header>
        <div ref={reorder.scrollRef} className="min-h-0 space-y-5 overflow-y-auto overscroll-contain p-4 sm:px-6">
          <form className="flex flex-col items-stretch gap-2 rounded-xl border border-hairline bg-powder p-3 sm:flex-row sm:items-end" onSubmit={(event) => {
            event.preventDefault();
            change({ tenantId, operation: "create", name }, "Category added.");
          }}>
            <label className="min-w-0 flex-1 text-sm font-semibold text-ink">
              New category
              <input required maxLength={80} placeholder="e.g. Hair care" value={name} onChange={(event) => setName(event.target.value)}
                disabled={pending} className={inputClasses() + " mt-1"} />
            </label>
            <Button type="submit" variant="brand" size="form" disabled={pending || !name.trim()}>Add category</Button>
          </form>
          {pending && <p role="status" className="text-sm text-muted">Saving…</p>}
          {feedback && <p role={feedback.error ? "alert" : "status"} className={feedback.error ? "text-sm text-danger" : "text-sm text-muted"}>{feedback.message}</p>}
          {active.length === 0 && <EmptyState compact title="No active categories" description="Add a category to organize your services." />}
          {active.length > 0 && (
            <section aria-label="Active categories">
              <h3 className="text-sm font-semibold text-ink">Active categories</h3>
              <p id={reorderHintId} className="mb-2 mt-1 text-xs text-muted">
                Drag the dotted handle to reorder. With the handle focused, use the Up or Down arrow key.
              </p>
              <ol ref={reorder.listRef} className="divide-y divide-hairline rounded-xl border border-hairline">
                {active.map((category, index) => {
                  const target = { tenantId, id: category.id };
                  const drop = reorder.preview?.targetId === category.id ? reorder.preview : null;
                  return (
                    <li key={category.id} data-category-id={category.id}
                      className={`relative space-y-2 p-3 ${reorder.draggedId === category.id ? "bg-mist" : ""}`}>
                      {drop && <span aria-hidden className={`pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-burnt ${drop.before ? "top-0" : "bottom-0"}`} />}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <Button variant="ghost" size="md"
                          className={`size-11 shrink-0 touch-none select-none p-0 text-glyph ${reorder.draggedId === category.id ? "!cursor-grabbing" : "!cursor-grab"}`}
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
                              change({ ...target, operation: "move", targetId: neighbor.id, before }, "Category order saved.");
                            }
                          }}>
                          <span aria-hidden className="grid grid-cols-2 gap-0.5">
                            {["top-left", "top-right", "middle-left", "middle-right", "bottom-left", "bottom-right"].map((dot) => (
                              <span key={dot} className="size-1 rounded-full bg-current" />
                            ))}
                          </span>
                        </Button>
                        <span className="min-w-0 flex-1 basis-28 [overflow-wrap:anywhere] text-sm font-semibold text-ink">{category.name}</span>
                        <div className="flex flex-wrap gap-1">
                          <Button variant="ghost" size="sm" disabled={pending} aria-label={`Rename ${category.name}`}
                            onClick={() => setEditing(category.id)}>Rename</Button>
                          <Button variant="ghost" size="sm" disabled={pending} aria-label={`Archive ${category.name}`}
                            onClick={() => change({ ...target, operation: "archive" }, "Category archived. Existing services kept their category.")}>Archive</Button>
                        </div>
                      </div>
                      {editing === category.id && (
                        <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
                          event.preventDefault();
                          const newName = new FormData(event.currentTarget).get("name");
                          if (typeof newName === "string") change({ ...target, operation: "rename", name: newName }, "Category renamed.");
                        }}>
                          <label className="min-w-0 flex-1 basis-40 text-sm font-semibold text-ink">
                            Category name
                            <input name="name" required maxLength={80} defaultValue={category.name}
                              disabled={pending} className={inputClasses() + " mt-1"} />
                          </label>
                          <Button type="submit" variant="brand" size="form" disabled={pending}>Save</Button>
                          <Button variant="secondary" size="form" disabled={pending} onClick={() => setEditing(null)}>Cancel</Button>
                        </form>
                      )}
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
                {archived.map(({ id, name }) => (
                  <li key={id} className="flex items-center justify-between gap-2 p-3">
                    <span className="min-w-0 [overflow-wrap:anywhere] text-sm text-muted">{name}</span>
                    <Button variant="outline" size="sm" disabled={pending} aria-label={`Restore ${name}`}
                      onClick={() => change({ tenantId, id, operation: "restore" }, "Category restored.")}>Restore</Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <footer className="flex shrink-0 justify-end border-t border-hairline px-4 py-3 sm:px-6">
          <Button variant="outline" size="md" disabled={pending} onClick={dismiss}>Done</Button>
        </footer>
      </div>
    </Modal>
  );
}
