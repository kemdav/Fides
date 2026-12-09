"use client";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useSyncExternalStore } from "react";
import type { JSX, ReactNode } from "react";
import { saveTourProgressAction } from "@/app/actions/tutorial";
import { Button } from "@/components/ui/button";
import { DashboardModal, DashboardModalBody, DashboardModalFooter, DashboardModalHeader } from "@/components/ui/dashboard-modal";
import { cn } from "@/lib/utils";
import { TourScene } from "./booking-tour-scenes";
import { TOUR_STEPS } from "./booking-tour-sample";
import { clampStep, toLocalValue } from "./model";
import type { TourProgress, TourStatus } from "./model";

const steps = TOUR_STEPS;

type TourContext = { start: () => void };
const BookingTourContext = createContext<TourContext | null>(null);

function tourStorage(key: string) {
  const listeners = new Set<() => void>();
  let fallback: string | undefined;

  return {
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      window.addEventListener("storage", listener);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", listener);
      };
    },
    snapshot(): string | null {
      if (fallback !== undefined) return fallback;
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    save(value: string): void {
      try {
        window.localStorage.setItem(key, value);
        fallback = undefined;
      } catch {
        fallback = value;
      }
      listeners.forEach((listener) => listener());
    },
  };
}

const serverSnapshot = (): null => null;

export function useBookingTour(): TourContext | null {
  return useContext(BookingTourContext);
}

/** what the server knows about this visitor: a customer whose place is kept in their account, or someone whose guide stays in the browser */
export type BookingTourSync = { syncs: true; saved: TourProgress | null } | { syncs: false };

export function BookingTourProvider({ slug, sync, children }: { slug: string; sync: BookingTourSync; children: ReactNode }): JSX.Element {
  const pathname = usePathname();
  const base = `/${slug}`;
  const path = pathname === base ? "/" : pathname.startsWith(`${base}/`) ? pathname.slice(base.length) : pathname;
  const inPortal = path === "/customer" || path.startsWith("/customer/");
  const eligible = inPortal || ["/", "/services", "/book", "/about", "/contact"].includes(path);
  const storage = useMemo(() => tourStorage(`fides:customer-booking-tour:${slug}`), [slug]);
  const stored = useSyncExternalStore(storage.subscribe, storage.snapshot, serverSnapshot);
  const index = steps.findIndex((_, position) => String(position) === stored);
  const step = eligible ? steps[index] : undefined;
  const titleId = useId();
  const syncs = sync.syncs;
  const savedStatus = sync.syncs ? sync.saved?.status : undefined;
  const savedStep = sync.syncs ? sync.saved?.step : undefined;

  // the account keeps the place for customers. a failed save is not worth interrupting the guide for
  const persist = useCallback((progress: TourProgress): void => {
    if (syncs) void saveTourProgressAction({ slug, tour: "booking", ...progress });
  }, [slug, syncs]);

  function goTo(position: number): void {
    storage.save(String(position));
    persist({ status: "in_progress", step: position });
  }

  function finish(status: Exclude<TourStatus, "in_progress">): void {
    storage.save("done");
    persist({ status, step: Math.max(0, index) });
  }

  // a customer's saved place wins over this browser's. a place only kept in this browser moves to their account
  useEffect(() => {
    if (!syncs) return;
    if (savedStatus !== undefined && savedStep !== undefined) {
      const value = toLocalValue({ status: savedStatus, step: clampStep(savedStep, steps.length) });
      if (storage.snapshot() !== value) storage.save(value);
      return;
    }
    const local = storage.snapshot();
    if (local === "done") persist({ status: "completed", step: steps.length - 1 });
    else if (local !== null && /^\d+$/.test(local)) persist({ status: "in_progress", step: clampStep(Number(local), steps.length) });
  }, [syncs, savedStatus, savedStep, storage, persist]);

  return (
    <BookingTourContext.Provider value={eligible ? { start: () => goTo(0) } : null}>
      {children}
      {step && (
        <DashboardModal open onClose={() => finish("dismissed")} labelledBy={titleId} closeOnBackdrop className="max-w-xl!">
          <DashboardModalHeader titleId={titleId} title={step.title} description={`Step ${index + 1} of ${steps.length} · How booking works`}
            closeLabel="Close Booking Guide" onClose={() => finish("dismissed")} />
          <DashboardModalBody>
            <TourScene step={step.key} />
            <p role="status" aria-atomic="true" className="text-sm leading-6 text-body">{step.text}</p>
            <ol className="flex items-center justify-center gap-1.5" aria-label="Progress">
              {steps.map((item, position) => (
                <li key={item.key} aria-current={position === index ? "step" : undefined}
                  className={cn("h-1.5 rounded-full transition-all", position === index ? "w-6 bg-burnt" : "w-1.5 bg-hairline")}>
                  <span className="sr-only">{item.title}</span>
                </li>
              ))}
            </ol>
          </DashboardModalBody>
          <DashboardModalFooter className="max-sm:[&>*]:flex-1">
            <Button variant="ghost" size="dialog" className="sm:mr-auto" onClick={() => finish("dismissed")}>Skip</Button>
            {index > 0 && <Button variant="secondary" size="dialog" onClick={() => goTo(index - 1)}>Back</Button>}
            {index + 1 < steps.length
              ? <Button variant="brand" size="dialog" onClick={() => goTo(index + 1)}>Next</Button>
              : <Button variant="brand" size="dialog" onClick={() => finish("completed")}>Done</Button>}
          </DashboardModalFooter>
        </DashboardModal>
      )}
    </BookingTourContext.Provider>
  );
}

export function BookingTourTrigger({ className }: { className?: string }): JSX.Element | null {
  const tour = useBookingTour();
  if (!tour) return null;

  return (
    <Button variant="ghost" size="sm" className={cn("text-burnt", className)} onClick={tour.start}>
      How booking works
    </Button>
  );
}
