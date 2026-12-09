"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useState, useSyncExternalStore } from "react";
import type { JSX, ReactNode } from "react";
import { saveTourProgressAction } from "@/app/actions/tutorial";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TourExample } from "./booking-tour-scenes";
import { TOURS } from "./tour-steps";
import type { TourStep } from "./tour-steps";
import { TourSpotlight } from "./booking-tour-spotlight";
import { clampStep, toLocalValue } from "./model";
import type { TourKey, TourProgress, TourStatus } from "./model";

type TourContext = { start: (tour?: TourKey) => void };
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

/** what the server knows about this visitor: a customer whose place is kept in their account, or someone whose guides stay in the browser */
export type BookingTourSync = { syncs: true; saved: Record<TourKey, TourProgress | null> } | { syncs: false };

const STORAGE_KEYS: Record<TourKey, string> = { booking: "customer-booking-tour", storefront: "storefront-tour" };

/** My Bookings can be served from either address */
function onStepPage(path: string, step: TourStep): boolean {
  return path === step.path || (step.path === "/customer/bookings" && path === "/customer/appointments");
}

/** one guide: where the visitor is in it, how to move, and how that is remembered (in the browser, and in the account for customers) */
function useTourRunner({ tour, slug, sync, path }: { tour: TourKey; slug: string; sync: BookingTourSync; path: string }) {
  const router = useRouter();
  const { steps } = TOURS[tour];
  const base = `/${slug}`;
  const storage = useMemo(() => tourStorage(`fides:${STORAGE_KEYS[tour]}:${slug}`), [tour, slug]);
  const stored = useSyncExternalStore(storage.subscribe, storage.snapshot, serverSnapshot);
  const index = steps.findIndex((_, position) => String(position) === stored);
  const step: TourStep | undefined = steps[index];
  // set while a step is moving to another page, so the guide stays on screen instead of flashing away
  const [heading, setHeading] = useState<{ key: string; from: string } | null>(null);
  const syncs = sync.syncs;
  const saved = sync.syncs ? sync.saved[tour] : null;
  const savedStatus = saved?.status;
  const savedStep = saved?.step;

  // the account keeps the place for customers. a failed save is not worth interrupting the guide for
  const persist = useCallback((progress: TourProgress): void => {
    if (syncs) void saveTourProgressAction({ slug, tour, ...progress });
  }, [slug, syncs, tour]);

  /** moves to a step and takes the visitor to the page it points at */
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
  }, [syncs, savedStatus, savedStep, storage, persist, steps.length]);

  const onPage = step ? onStepPage(path, step) : false;
  const travelling = step !== undefined && heading !== null && heading.key === step.key && heading.from === path;
  return { steps, index, step, stored, onPage, travelling, goTo, finish, resume: () => { if (step) router.push(`${base}${step.path}`); } };
}

const STOREFRONT_PATHS = ["/", "/services", "/book", "/about", "/contact"];

export function BookingTourProvider({ slug, sync, children }: { slug: string; sync: BookingTourSync; children: ReactNode }): JSX.Element {
  const pathname = usePathname();
  const base = `/${slug}`;
  const path = pathname === base ? "/" : pathname.startsWith(`${base}/`) ? pathname.slice(base.length) : pathname;
  const inPortal = path === "/customer" || path.startsWith("/customer/");
  const scope: TourKey | null = inPortal ? "booking" : STOREFRONT_PATHS.includes(path) ? "storefront" : null;
  const titleId = useId();
  const booking = useTourRunner({ tour: "booking", slug, sync, path });
  const storefront = useTourRunner({ tour: "storefront", slug, sync, path });
  const runner = scope === "booking" ? booking : scope === "storefront" ? storefront : null;
  const active = runner?.step;
  const steps = runner?.steps ?? [];
  const index = runner?.index ?? 0;

  return (
    <BookingTourContext.Provider value={scope ? { start: (tour = scope) => (tour === "booking" ? booking : storefront).goTo(0) } : null}>
      {children}
      {runner && active && (runner.onPage || runner.travelling) && (
        <TourSpotlight target={active.target} titleId={titleId} title={active.title}
          progress={`Step ${index + 1} of ${steps.length}`} onClose={() => runner.finish("dismissed")}
          footer={
            <>
              <Button variant="ghost" size="sm" className="mr-auto" onClick={() => runner.finish("dismissed")}>Skip</Button>
              {index > 0 && <Button variant="secondary" size="sm" onClick={() => runner.goTo(index - 1)}>Back</Button>}
              {index + 1 < steps.length
                ? <Button variant="brand" size="sm" onClick={() => runner.goTo(index + 1)}>Next</Button>
                : <Button variant="brand" size="sm" onClick={() => runner.finish("completed")}>Done</Button>}
            </>
          }>
          <p className="text-sm leading-6 text-body">{active.text}</p>
          {active.scene && <TourExample scene={active.scene} />}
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
      {runner && active && !runner.onPage && !runner.travelling && (
        <section aria-label="Booking guide" className="fixed inset-x-3 bottom-3 z-40 flex items-center gap-2 rounded-2xl border border-hairline bg-white p-3 shadow-popover print:hidden sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-96">
          <p className="min-w-0 flex-1 text-sm text-body">
            <span className="block text-xs font-semibold text-muted">{TOURS[scope === "booking" ? "booking" : "storefront"].label} · Step {index + 1} of {steps.length}</span>
            {active.title}
          </p>
          <Button variant="ghost" size="sm" onClick={() => runner.finish("dismissed")}>Skip</Button>
          <Button variant="brand" size="sm" onClick={runner.resume}>Resume</Button>
        </section>
      )}
      {scope === "storefront" && !storefront.step && <StorefrontTourLauncher firstVisit={storefront.stored === null} onStart={() => storefront.goTo(0)} />}
    </BookingTourContext.Provider>
  );
}

/**
 * the one place the storefront guide starts: a pill in the corner of every public page, clear of the header and the chat button.
 * it reads as a guide at a glance: a help icon, the words "Quick tour" and what it covers. a first-time visitor sees it open with
 * a gentle ring around the icon. once they have used or closed the guide it shrinks to the icon and opens on hover or focus.
 */
function StorefrontTourLauncher({ firstVisit, onStart }: { firstVisit: boolean; onStart: () => void }): JSX.Element {
  const name = `Quick tour: ${TOURS.storefront.label}`;
  return (
    <Button variant="outline" size="md" onClick={onStart} aria-haspopup="dialog" aria-label={name} title={name}
      className={cn(
        "group fixed bottom-4 left-4 z-30 h-14 gap-0 rounded-full! border-burnt/25! bg-white! p-1.5! text-left text-burnt! shadow-popover transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lg print:hidden sm:bottom-6 sm:left-6",
        "motion-safe:animate-[rise-in_500ms_ease-out_600ms_both]",
        firstVisit && "pr-5!",
      )}>
      <span aria-hidden="true" className="relative grid size-11 shrink-0 place-items-center rounded-full bg-burnt text-on-burnt">
        {firstVisit && <span className="absolute inset-0 rounded-full bg-burnt/40 [animation-iteration-count:3] motion-safe:animate-ping" />}
        <Icon name="help" className="relative size-6" />
      </span>
      <span className={cn(
        "flex flex-col justify-center overflow-hidden whitespace-nowrap transition-[max-width,opacity,margin] duration-200",
        firstVisit
          ? "ml-3 max-w-56"
          : "ml-0 max-w-0 opacity-0 group-hover:ml-3 group-hover:max-w-56 group-hover:pr-3 group-hover:opacity-100 group-focus-visible:ml-3 group-focus-visible:max-w-56 group-focus-visible:pr-3 group-focus-visible:opacity-100",
      )}>
        <span className="text-[11px] font-bold uppercase leading-4 tracking-wider text-muted">Quick tour</span>
        <span className="text-sm font-semibold leading-5 text-ink">{TOURS.storefront.label}</span>
      </span>
    </Button>
  );
}

export function BookingTourTrigger({ className }: { className?: string }): JSX.Element | null {
  const tour = useBookingTour();
  if (!tour) return null;

  return (
    <Button variant="ghost" size="sm" className={cn("text-burnt", className)} onClick={() => tour.start()}>
      {TOURS.booking.label}
    </Button>
  );
}
