"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useState, useSyncExternalStore } from "react";
import type { JSX, ReactNode } from "react";
import { saveTourProgressAction } from "@/app/actions/tutorial";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TourExample } from "./booking-tour-scenes";
import { TOUR_STEPS } from "./booking-tour-sample";
import type { TourStep } from "./booking-tour-sample";
import { TourSpotlight } from "./booking-tour-spotlight";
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
  const router = useRouter();
  const base = `/${slug}`;
  const path = pathname === base ? "/" : pathname.startsWith(`${base}/`) ? pathname.slice(base.length) : pathname;
  const inPortal = path === "/customer" || path.startsWith("/customer/");
  const eligible = inPortal || ["/", "/services", "/book", "/about", "/contact"].includes(path);
  const storage = useMemo(() => tourStorage(`fides:customer-booking-tour:${slug}`), [slug]);
  const stored = useSyncExternalStore(storage.subscribe, storage.snapshot, serverSnapshot);
  const index = steps.findIndex((_, position) => String(position) === stored);
  const step: TourStep | undefined = steps[index];
  const titleId = useId();
  // set while a step is moving to another page, so the guide stays on screen instead of flashing away
  const [heading, setHeading] = useState<{ key: string; from: string } | null>(null);
  const syncs = sync.syncs;
  const savedStatus = sync.syncs ? sync.saved?.status : undefined;
  const savedStep = sync.syncs ? sync.saved?.step : undefined;

  // the account keeps the place for customers. a failed save is not worth interrupting the guide for
  const persist = useCallback((progress: TourProgress): void => {
    if (syncs) void saveTourProgressAction({ slug, tour: "booking", ...progress });
  }, [slug, syncs]);

  /** moves to a step and takes the customer to the page it points at */
  function goTo(position: number): void {
    storage.save(String(position));
    persist({ status: "in_progress", step: position });
    const next = steps[position];
    if (next && !onStepPage(path, next)) {
      setHeading({ key: next.key, from: path });
      router.push(`${base}${next.path}`);
    }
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

  const active = inPortal ? step : undefined;
  const onPage = active ? onStepPage(path, active) : false;
  const travelling = active !== undefined && heading?.key === active.key && heading.from === path;

  return (
    <BookingTourContext.Provider value={eligible ? { start: () => goTo(0) } : null}>
      {children}
      {active && (onPage || travelling) && (
        <TourSpotlight target={active.target} titleId={titleId} title={active.title}
          progress={`Step ${index + 1} of ${steps.length}`} onClose={() => finish("dismissed")}
          footer={
            <>
              <Button variant="ghost" size="sm" className="mr-auto" onClick={() => finish("dismissed")}>Skip</Button>
              {index > 0 && <Button variant="secondary" size="sm" onClick={() => goTo(index - 1)}>Back</Button>}
              {index + 1 < steps.length
                ? <Button variant="brand" size="sm" onClick={() => goTo(index + 1)}>Next</Button>
                : <Button variant="brand" size="sm" onClick={() => finish("completed")}>Done</Button>}
            </>
          }>
          <p className="text-sm leading-6 text-body">{active.text}</p>
          {"scene" in active && <TourExample scene={active.scene} />}
          <ol className="flex items-center gap-1.5" aria-label="Progress">
            {steps.map((item, position) => (
              <li key={item.key} aria-current={position === index ? "step" : undefined}
                className={cn("h-1.5 rounded-full transition-all", position === index ? "w-6 bg-burnt" : "w-1.5 bg-hairline")}>
                <span className="sr-only">{item.title}</span>
              </li>
            ))}
          </ol>
        </TourSpotlight>
      )}
      {active && !onPage && !travelling && (
        <section aria-label="Booking guide" className="fixed inset-x-3 bottom-3 z-40 flex items-center gap-2 rounded-2xl border border-hairline bg-white p-3 shadow-popover print:hidden sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-96">
          <p className="min-w-0 flex-1 text-sm text-body">
            <span className="block text-xs font-semibold text-muted">How booking works · Step {index + 1} of {steps.length}</span>
            {active.title}
          </p>
          <Button variant="ghost" size="sm" onClick={() => finish("dismissed")}>Skip</Button>
          <Button variant="brand" size="sm" onClick={() => router.push(`${base}${active.path}`)}>Resume</Button>
        </section>
      )}
    </BookingTourContext.Provider>
  );
}

/** My Bookings can be served from either address */
function onStepPage(path: string, step: TourStep): boolean {
  return path === step.path || (step.path === "/customer/bookings" && path === "/customer/appointments");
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
