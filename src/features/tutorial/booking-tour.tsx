"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useId, useMemo, useSyncExternalStore, useTransition } from "react";
import type { JSX, ReactNode } from "react";
import { saveTourProgressAction } from "@/app/actions/tutorial";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TourExample } from "./booking-tour-scenes";
import { TOURS } from "./tour-steps";
import type { TourStep } from "./tour-steps";
import { TourSpotlight } from "./booking-tour-spotlight";
import { clampStep, guestTourStorageKey, toLocalValue } from "./model";
import type { TourKey, TourProgress, TourState, TourStatus } from "./model";

type ResumeTour = { title: string; progress: string; resume: () => void; dismiss: () => void };
type TourContext = { start: (tour?: TourKey) => void; resume: ResumeTour | null };
const BookingTourContext = createContext<TourContext | null>(null);

function tourStorage(key: string | null) {
  const listeners = new Set<() => void>();
  let fallback: string | undefined;

  return {
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      if (key) window.addEventListener("storage", listener);
      return () => {
        listeners.delete(listener);
        if (key) window.removeEventListener("storage", listener);
      };
    },
    snapshot(): string | null {
      if (!key || fallback !== undefined) return fallback ?? null;
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    save(value: string): void {
      try {
        if (key) {
          window.localStorage.setItem(key, value);
          fallback = undefined;
        } else {
          fallback = value;
        }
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

/** My Bookings can be served from either address */
function onStepPage(path: string, step: TourStep): boolean {
  return path === step.path || (step.path === "/customer/bookings" && path === "/customer/appointments");
}

/** one guide: where the visitor is in it, how to move, and how that is remembered (in the browser, and in the account for customers) */
function useTourRunner({ tour, slug, sync, path }: { tour: TourKey; slug: string; sync: TourState; path: string }) {
  const router = useRouter();
  const { steps } = TOURS[tour];
  const base = `/${slug}`;
  const key = guestTourStorageKey(sync, tour, slug);
  const storage = useMemo(() => tourStorage(key), [key]);
  const browserValue = useSyncExternalStore(storage.subscribe, storage.snapshot, serverSnapshot);
  const saved = sync.kind === "customer" ? sync.saved[tour] : null;
  const stored = browserValue ?? (saved ? toLocalValue({ ...saved, step: clampStep(saved.step, steps.length) }) : null);
  const index = steps.findIndex((_, position) => String(position) === stored);
  const step: TourStep | undefined = steps[index];
  const [travelling, startNavigation] = useTransition();
  function persist(progress: TourProgress): void {
    if (sync.kind === "customer") {
      void saveTourProgressAction({ slug, tour, expectedProfileId: sync.profileId, ...progress }).catch(() => undefined);
    }
  }

  /** moves to a step and takes the visitor to the page it points at */
  function goTo(position: number): void {
    storage.save(String(position));
    persist({ status: "in_progress", step: position });
    const next = steps[position];
    if (next && !onStepPage(path, next)) {
      startNavigation(() => router.push(`${base}${next.path}`));
    }
  }

  function finish(status: Exclude<TourStatus, "in_progress">): void {
    storage.save("done");
    persist({ status, step: Math.max(0, index) });
  }

  const onPage = step ? onStepPage(path, step) : false;
  return {
    steps, index, step, stored, onPage, travelling, goTo, finish,
    resume: () => { if (step) startNavigation(() => router.push(`${base}${step.path}`)); },
  };
}

const STOREFRONT_PATHS = ["/", "/services", "/book", "/about", "/contact"];

export function BookingTourProvider({ slug, sync, children }: { slug: string; sync: TourState; children: ReactNode }): JSX.Element {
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
  const resume = runner && active && !runner.onPage && !runner.travelling ? {
    title: active.title,
    progress: `Step ${index + 1} of ${steps.length}`,
    resume: runner.resume,
    dismiss: () => runner.finish("dismissed"),
  } : null;

  return (
    <BookingTourContext.Provider value={scope ? { resume, start: (tour = scope) => (tour === "booking" ? booking : storefront).goTo(0) } : null}>
      {children}
      {runner && active && runner.onPage && (
        <TourSpotlight key={`${path}:${active.key}`} target={active.target} titleId={titleId} title={active.title}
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
      {scope === "storefront" && (!storefront.step || resume) && (
        <StorefrontTourLauncher firstVisit={storefront.stored === null} resumeLabel={resume?.progress}
          onStart={resume?.resume ?? (() => storefront.goTo(0))} />
      )}
    </BookingTourContext.Provider>
  );
}

/**
 * the one place the storefront guide starts: a pill in the corner of every public page, clear of the header and the chat button.
 * it reads as a guide at a glance: a help icon, the words "Quick tour" and what it covers. a first-time visitor sees it open with
 * a gentle ring around the icon. once they have used or closed the guide it shrinks to the icon and opens on hover or focus.
 */
function StorefrontTourLauncher({ firstVisit, resumeLabel, onStart }: { firstVisit: boolean; resumeLabel?: string; onStart: () => void }): JSX.Element {
  const name = resumeLabel ? `Resume booking guide: ${resumeLabel}` : `Quick tour: ${TOURS.storefront.label}`;
  return (
    <Button variant="outline" size="md" onClick={onStart} aria-haspopup="dialog" aria-label={name} title={name}
      className={cn(
        // `!` overrides Button size="md"'s `max-md:h-11` so the icon circle stays concentric inside the pill on phones
        "group fixed bottom-4 left-4 z-30 h-12! gap-0 rounded-full! border-burnt/25! bg-white! p-1.5! text-left text-burnt! shadow-popover transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lg print:hidden sm:bottom-6 sm:left-6 sm:h-14!",
        "motion-safe:animate-[rise-in_500ms_ease-out_600ms_both]",
        firstVisit && "pr-4! sm:pr-5!",
      )}>
      <span aria-hidden="true" className="relative grid size-9 shrink-0 place-items-center rounded-full bg-burnt text-on-burnt sm:size-11">
        {firstVisit && <span className="absolute inset-0 rounded-full bg-burnt/40 [animation-iteration-count:3] motion-safe:animate-ping" />}
        <Icon name="help" className="relative size-5 sm:size-6" />
      </span>
      <span className={cn(
        "flex flex-col justify-center overflow-hidden whitespace-nowrap transition-[max-width,opacity,margin] duration-200",
        firstVisit
          ? "ml-2.5 max-w-56 sm:ml-3"
          : "ml-0 max-w-0 opacity-0 group-hover:ml-2.5 group-hover:max-w-56 group-hover:pr-3 group-hover:opacity-100 group-focus-visible:ml-2.5 group-focus-visible:max-w-56 group-focus-visible:pr-3 group-focus-visible:opacity-100 sm:group-hover:ml-3 sm:group-focus-visible:ml-3",
      )}>
        <span className="text-xs font-bold uppercase leading-4 tracking-wider text-muted">{resumeLabel ? "Resume guide" : "Quick tour"}</span>
        <span className="text-sm font-semibold leading-5 text-ink">{resumeLabel ?? TOURS.storefront.label}</span>
      </span>
    </Button>
  );
}

export function BookingTourResume(): JSX.Element | null {
  const resume = useBookingTour()?.resume;
  if (!resume) return null;
  return (
    <section aria-label="Booking guide" className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-hairline bg-white p-3 print:hidden">
      <p className="min-w-0 flex-1 text-sm text-body">
        <span className="block text-xs font-semibold text-muted">{TOURS.booking.label} · {resume.progress}</span>
        {resume.title}
      </p>
      <Button variant="ghost" size="sm" onClick={resume.dismiss}>Skip</Button>
      <Button variant="brand" size="sm" onClick={resume.resume}>Resume</Button>
    </section>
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
