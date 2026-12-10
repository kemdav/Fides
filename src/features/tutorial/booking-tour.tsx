"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useId, useMemo, useRef, useSyncExternalStore } from "react";
import type { JSX, ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import { Button, buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { StorefrontTutorial } from "./storefront-tutorial";

export const RECEIPTS_TOUR_TARGET = "customer-receipts";
const receiptsPath = "/customer/receipts";

const steps = [
  { title: "Browse Services", text: "Find a service and review its price and duration before booking.", path: "/services", link: "Browse Services" },
  { title: "Book a Visit", text: "Choose a service, branch, and available time. You can book as a guest.", path: "/book", link: "Open Booking" },
  { title: "Receipts", text: "Sign in to your customer account to find payment receipts, check balances, and save a PDF.",
    path: receiptsPath, link: "Open Receipts", target: RECEIPTS_TOUR_TARGET },
] as const;

type TourContext = { start: () => void; activeTarget?: typeof RECEIPTS_TOUR_TARGET };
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

export function BookingTourProvider({ slug, children }: { slug: string; children: ReactNode }): JSX.Element {
  const pathname = usePathname();
  const base = `/${slug}`;
  const path = pathname === base ? "/" : pathname.startsWith(`${base}/`) ? pathname.slice(base.length) : pathname;
  if (path === "/customer" || path.startsWith("/customer/")) {
    return <CustomerBookingTour slug={slug} path={path}>{children}</CustomerBookingTour>;
  }
  return <StorefrontTutorial workspace={slug}>{children}</StorefrontTutorial>;
}

function CustomerBookingTour({ slug, path, children }: { slug: string; path: string; children: ReactNode }): JSX.Element {
  const base = `/${slug}`;
  const storage = useMemo(() => tourStorage(`fides:customer-booking-tour:${slug}`), [slug]);
  const stored = useSyncExternalStore(storage.subscribe, storage.snapshot, serverSnapshot);
  const index = steps.findIndex((_, position) => String(position) === stored);
  const step = steps[index];
  const stepPath = step && step.path !== receiptsPath ? "/customer/services" : step?.path;
  const current = stepPath === path;
  const titleId = useId();
  const panel = useRef<HTMLElement>(null);
  const spacer = useRef<HTMLDivElement>(null);
  const done = (): void => storage.save("done");
  const showing = step !== undefined;

  useEffect(() => {
    const element = panel.current;
    const space = spacer.current;
    if (!showing || !element || !space) return;
    const update = (): void => { space.style.height = `${element.offsetHeight + 20}px`; };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [showing]);

  return (
    <BookingTourContext.Provider value={{
      start: () => storage.save("0"),
      activeTarget: current && step && "target" in step ? step.target : undefined,
    }}>
      {children}
      {step && stepPath && (
        <>
          <div ref={spacer} className="print:hidden" aria-hidden />
          <section ref={panel} aria-labelledby={titleId}
            className="fixed inset-x-0 bottom-0 z-40 max-h-[50dvh] min-w-0 overflow-y-auto overscroll-contain rounded-t-2xl border border-hairline bg-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-popover print:hidden sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-96 sm:rounded-2xl sm:p-4">
            <div className="flex items-start justify-between gap-2">
              <div role="status" aria-atomic="true">
                <p className="text-xs font-semibold text-muted">Step {index + 1} of {steps.length}</p>
                <h2 id={titleId} className="font-display text-xl text-ink">{step.title}</h2>
              </div>
              <Button variant="ghost" size="sm" className="size-9 shrink-0 p-0!" aria-label="Close Booking Guide" onClick={done}>
                <Icon name="close" className="size-4" />
              </Button>
            </div>
            <p className="mt-1 text-sm leading-5 text-muted">{current && "target" in step
              ? "Search or filter your payment history, then open a receipt to view or print it."
              : step.text}</p>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {!current && (
                <Link href={`${base}${stepPath}`}
                  className={buttonClasses({ variant: "outline", size: "sm", className: "max-md:h-11" })}>
                  {step.link}
                </Link>
              )}
              <div className="ml-auto flex gap-1">
                {index > 0 && <Button variant="ghost" size="sm" onClick={() => storage.save(String(index - 1))}>Back</Button>}
                {index + 1 < steps.length
                  ? <Button variant="brand" size="sm" onClick={() => storage.save(String(index + 1))}>Next</Button>
                  : <Button variant="brand" size="sm" onClick={done}>Done</Button>}
              </div>
            </div>
          </section>
        </>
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
