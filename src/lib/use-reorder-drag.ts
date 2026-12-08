import { useEffect, useRef, useState } from "react";
import type { PointerEvent, RefObject } from "react";

type DropTarget = { targetId: string; before: boolean };
type Drag = { id: string; pointerId: number; x: number; y: number; handle: HTMLButtonElement; moved: boolean };
type Preview = DropTarget & { id: string };
type HandleEvent = PointerEvent<HTMLButtonElement>;
type ReorderDrag<T extends HTMLElement> = {
  listRef: RefObject<T | null>;
  scrollRef: RefObject<HTMLDivElement | null>;
  preview: Preview | null;
  draggedId: string | null;
  start: (event: HandleEvent, id: string) => void;
  move: (event: HandleEvent) => void;
  finish: (event: HandleEvent) => void;
  cancel: () => void;
};

const dragThreshold = 4;
const scrollEdge = 40;
const scrollStep = 12;

function findDrop(list: HTMLElement, { id, x, y }: Drag): DropTarget | null {
  const bounds = list.getBoundingClientRect();
  if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) return null;

  for (const row of list.querySelectorAll<HTMLElement>("[data-reorder-id]")) {
    const bounds = row.getBoundingClientRect();
    const targetId = row.dataset.reorderId;
    if (targetId && targetId !== id && y <= bounds.bottom) {
      return { targetId, before: y < bounds.top + bounds.height / 2 };
    }
    if (targetId === id && y >= bounds.top && y <= bounds.bottom) return null;
  }
  return null;
}

export function useReorderDrag<T extends HTMLElement>(onDrop: (id: string, target: DropTarget) => void): ReorderDrag<T> {
  const listRef = useRef<T>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const frame = useRef(0);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function track(): void {
    const current = drag.current;
    const list = listRef.current;
    const scroll = scrollRef.current;
    if (!current || !list) return;

    const { left, right, top, bottom } = scroll?.getBoundingClientRect() ??
      { left: 0, right: window.innerWidth, top: 0, bottom: window.innerHeight };
    const { x, y, id } = current;
    const inside = x >= left && x <= right && y >= top && y <= bottom;
    if (inside) {
      const delta = y < top + scrollEdge ? -scrollStep : y > bottom - scrollEdge ? scrollStep : 0;
      if (delta && scroll) scroll.scrollTop += delta;
      else if (delta) window.scrollBy({ top: delta, behavior: "instant" });
    }

    const target = inside ? findDrop(list, current) : null;
    setPreview((previous) => {
      if (!target) return null;
      if (previous?.id === id && previous.targetId === target.targetId && previous.before === target.before) return previous;
      return { id, ...target };
    });
    frame.current = requestAnimationFrame(track);
  }

  function start(event: HandleEvent, id: string): void {
    if (drag.current || !event.isPrimary || event.button !== 0) return;
    const handle = event.currentTarget;
    handle.focus({ preventScroll: true });
    handle.setPointerCapture(event.pointerId);
    drag.current = { id, pointerId: event.pointerId, x: event.clientX, y: event.clientY, handle, moved: false };
  }

  function move(event: HandleEvent): void {
    const current = drag.current;
    if (current?.pointerId !== event.pointerId) return;
    if (!current.moved) {
      if (Math.hypot(event.clientX - current.x, event.clientY - current.y) < dragThreshold) return;
      current.moved = true;
      setDraggedId(current.id);
      frame.current = requestAnimationFrame(track);
    }
    current.x = event.clientX;
    current.y = event.clientY;
  }

  function cancel(): void {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    if (current.handle.hasPointerCapture(current.pointerId)) current.handle.releasePointerCapture(current.pointerId);
    cancelAnimationFrame(frame.current);
    setDraggedId(null);
    setPreview(null);
  }

  function finish(event: HandleEvent): void {
    const current = drag.current;
    const list = listRef.current;
    const bounds = scrollRef.current?.getBoundingClientRect();
    if (current?.pointerId !== event.pointerId || !list) return;
    const { clientX: x, clientY: y } = event;
    const inside = !bounds || (x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom);
    const target = current.moved && inside
      ? findDrop(list, { ...current, x, y })
      : null;
    cancel();
    if (target) onDrop(current.id, target);
  }

  return { listRef, scrollRef, preview, draggedId, start, move, finish, cancel };
}
