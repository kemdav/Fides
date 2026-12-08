"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition, type FormEvent, type ReactElement } from "react";
import { Icon } from "@/components/admin/icon";
import { Button, buttonClasses, inputClasses, Modal } from "@/components/ui";
import { MascotLoadingDialog } from "@/components/ui/mascot-loading-dialog";
import { useTenant } from "@/providers/tenant-provider";
import { BookingConfirmationModal } from "./booking-confirmation-modal";
import {
  editBooking,
  formatMessageTime,
  greeting,
  messageId,
  respond,
  respondToOption,
  type ConciergeContext,
  type ConciergeReply,
} from "./concierge-script";
import type {
  ConciergeBookingDraft,
  ConciergeBusinessInfo,
  ConciergeDraftState,
  ConciergeMessage,
  ConciergeOption,
  ConciergeService,
} from "./concierge-types";

const MAIN_MENU_IDS = new Set(["book", "services", "hours", "location"]);

export type ConciergeDrawerProps = {
  open: boolean;
  /** when the drawer was first opened; shown as the greeting's time */
  openedAt?: string;
  onClose: () => void;
  businessName: string;
  services: ConciergeService[];
  contactHref: string;
};

export function ConciergeDrawer({
  open,
  openedAt,
  onClose,
  businessName,
  services,
  contactHref,
}: ConciergeDrawerProps): ReactElement {
  const tenant = useTenant();
  const business: ConciergeBusinessInfo = {
    name: businessName,
    about: tenant.about,
    phone: tenant.phone,
    email: tenant.email,
    address: tenant.address,
    hours: { monFri: tenant.hours_mon_fri, sat: tenant.hours_sat, sun: tenant.hours_sun },
    showHours: tenant.show_opening_hours !== false,
    contactHref,
  };
  const router = useRouter();
  const [routing, startRouting] = useTransition();
  const titleId = useId();
  const inputId = useId();
  const [messages, setMessages] = useState<ConciergeMessage[]>(() => [greeting(business)]);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState<ConciergeDraftState>({});
  const [reviewDraft, setReviewDraft] = useState<ConciergeBookingDraft | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  // keep the newest message in view, also when reopening (a hidden list cannot scroll)
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, typing, open]);

  function reply(next: ConciergeMessage, review?: ConciergeBookingDraft): void {
    setTyping(true);
    if (timer.current) clearTimeout(timer.current);
    // longer answers "type" a little longer so replies feel natural
    const delay = 450 + Math.min(next.text.length * 6, 900);
    timer.current = setTimeout(() => {
      setTyping(false);
      setMessages((current) => [...current, { ...next, time: formatMessageTime(new Date()) }]);
      if (review) setReviewDraft(review);
    }, delay);
  }

  function say(text: string): void {
    setMessages((current) => [
      ...current,
      { id: messageId(), role: "user", text, time: formatMessageTime(new Date()) },
    ]);
  }

  function apply(result: ConciergeReply): void {
    if (result.draft) setDraft(result.draft);
    // with a message, the confirmation opens once the message is in
    if (result.message) reply(result.message, result.review);
    else if (result.review) setReviewDraft(result.review);
  }

  function context(): ConciergeContext {
    return { business, services, draft };
  }

  function handleOption(option: ConciergeOption): void {
    if (option.kind === "link" || typing) return;
    say(option.label);
    apply(respondToOption(option, context()));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const form = event.currentTarget;
    const field = form.elements.namedItem("message");
    const text = field instanceof HTMLInputElement ? field.value.trim() : "";
    if (!text || typing) return;
    form.reset();
    say(text);
    apply(respond(text, context()));
  }

  function handleConfirm(): void {
    if (!reviewDraft) return;
    setReviewDraft(null);
    // a booking needs a signed-in customer, so confirming sends them to log in.
    // todo(ai-concierge) backend: nothing is saved yet. the backend should keep
    // the confirmed draft (service, date, time) through login, e.g. a `next`
    // param or a pending-booking record, then create the booking afterwards.
    // the login page does not read any return param today.
    startRouting(() => {
      router.push(`/${tenant.slug}/login`);
    });
  }

  function handleEdit(): void {
    if (!reviewDraft) return;
    setReviewDraft(null);
    say("Edit details");
    apply(editBooking(reviewDraft, services));
  }

  const lastMessage = messages[messages.length - 1];
  const conciergeAvatar = (
    <span aria-hidden className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-burnt/10 text-burnt">
      <Icon name="bot" weight="medium" className="size-4" />
    </span>
  );

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        unstyled
        closeOnBackdrop
        labelledBy={titleId}
        className="my-0 mr-0 ml-auto h-dvh max-h-dvh w-full max-w-[420px] flex-col bg-white text-ink shadow-sheet open:flex sm:rounded-l-2xl"
      >
        <header className="flex items-center gap-3 border-b border-line px-5 py-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-burnt/10 text-burnt">
            <Icon name="bot" weight="medium" className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="truncate text-base font-semibold text-ink">
              {businessName} Concierge
            </h2>
            <p className="text-xs text-subtle">AI assistant · usually replies instantly</p>
          </div>
          <Button
            variant="ghost"
            size="md"
            onClick={onClose}
            aria-label="Close chat"
            className="-mr-2 size-10 shrink-0 p-0! text-subtle"
          >
            <Icon name="close" className="size-5" />
          </Button>
        </header>
  
        <div
          ref={listRef}
          role="log"
          aria-live="polite"
          aria-label="Conversation"
          className="flex flex-1 flex-col gap-4 overflow-y-auto bg-mist px-4 py-5 sm:px-5"
        >
          {messages.map((message) => {
            const isLatest = message === lastMessage;
            const time = message.time ?? (message.id === "greeting" ? openedAt : undefined);
  
            if (message.role === "user") {
              return (
                <div key={message.id} className="concierge-msg-in flex flex-col items-end gap-1">
                  <p className="max-w-[88%] whitespace-pre-line rounded-2xl rounded-br-md bg-burnt px-4 py-2.5 text-sm/6 text-on-burnt sm:max-w-[80%]">
                    {message.text}
                  </p>
                  {time ? <span className="px-1 text-xs text-subtle">{time}</span> : null}
                </div>
              );
            }
  
            const options = isLatest ? (message.options ?? []) : [];
            const choiceOptions = options.filter((option) => option.kind === "reply" && option.detail);
            const chipOptions = options.filter((option) => !(option.kind === "reply" && option.detail));
            // the main menu sits in an even 2x2 grid; other chips wrap naturally
            const isMainMenu = chipOptions.length > 1 && chipOptions.every((option) => MAIN_MENU_IDS.has(option.id));
  
            return (
              <div key={message.id} className="concierge-msg-in flex items-start gap-2">
                {conciergeAvatar}
                <div className="flex min-w-0 max-w-[88%] flex-col items-start gap-2 sm:max-w-[80%]">
                  <p className="whitespace-pre-line rounded-2xl rounded-tl-md border border-hairline bg-white px-4 py-2.5 text-sm/6 text-ink">
                    {message.text}
                  </p>
  
                  {message.draft ? (
                    <div className="flex w-full flex-col gap-3 rounded-2xl border border-hairline bg-white p-4">
                      <div className="flex flex-col gap-0.5">
                        <p className="text-xs font-semibold uppercase text-burnt">{message.draft.service.category}</p>
                        <p className="text-sm font-semibold text-ink">{message.draft.service.name}</p>
                      </div>
                      <ul className="flex flex-col gap-1.5 text-sm text-body">
                        <li className="flex items-center gap-2">
                          <Icon name="calendar" className="size-4 text-subtle" /> {message.draft.dateLabel}
                        </li>
                        <li className="flex items-center gap-2">
                          <Icon name="clock" className="size-4 text-subtle" /> {message.draft.time} · {message.draft.service.duration}
                        </li>
                      </ul>
                      <p className="text-sm font-semibold text-ink">{message.draft.service.price}</p>
                      {isLatest ? (
                        <Button
                          variant="brand"
                          size="dialog"
                          onClick={() => setReviewDraft(message.draft ?? null)}
                          className="w-full"
                        >
                          Review booking
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
  
                  {choiceOptions.length > 0 ? (
                    <div className="flex w-full flex-col gap-2">
                      {choiceOptions.map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          disabled={typing}
                          onClick={() => handleOption(option)}
                          className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-white px-3.5 py-2.5 text-left transition-colors hover:border-burnt/50 hover:bg-burnt/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold text-ink">{option.label}</span>
                            {option.kind === "reply" && option.detail ? (
                              <span className="block text-xs text-subtle">{option.detail}</span>
                            ) : null}
                          </span>
                          <Icon name="chevron-right" className="size-4 shrink-0 text-subtle" />
                        </button>
                      ))}
                    </div>
                  ) : null}
  
                  {chipOptions.length > 0 ? (
                    <div className={isMainMenu ? "grid w-full grid-cols-2 gap-2" : "flex flex-wrap gap-2"}>
                      {chipOptions.map((option) =>
                        option.kind === "link" ? (
                          <Link
                            key={option.id}
                            href={option.href}
                            {...(option.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                            className={buttonClasses({ variant: "brand", size: "sm", className: "rounded-full!" })}
                          >
                            {option.label}
                            <Icon name="arrow-right" weight="medium" className="size-4" />
                          </Link>
                        ) : (
                          <button
                            key={option.id}
                            type="button"
                            disabled={typing}
                            onClick={() => handleOption(option)}
                            className={buttonClasses({
                              variant: "brand-outline",
                              size: "sm",
                              className: isMainMenu
                                ? "h-auto! min-h-10 w-full rounded-full! bg-white px-4! py-2 text-center leading-tight text-balance whitespace-normal!"
                                : "rounded-full! bg-white",
                            })}
                          >
                            {option.label}
                          </button>
                        )
                      )}
                    </div>
                  ) : null}
  
                  {time ? <span className="px-1 text-xs text-subtle">{time}</span> : null}
                </div>
              </div>
            );
          })}
  
          {typing ? (
            <div className="concierge-msg-in flex items-start gap-2">
              {conciergeAvatar}
              <p
                className="flex items-center gap-1 rounded-2xl rounded-tl-md border border-hairline bg-white px-4 py-3.5"
                aria-label="Concierge is typing"
              >
                {[0, 160, 320].map((delay) => (
                  <span
                    key={delay}
                    aria-hidden
                    className="concierge-dot size-1.5 rounded-full bg-subtle"
                    style={{ animationDelay: `${delay}ms` }}
                  />
                ))}
              </p>
            </div>
          ) : null}
        </div>
  
        <form onSubmit={handleSubmit} className="flex flex-col gap-2 border-t border-line bg-white px-5 py-4">
          <div className="flex items-center gap-2">
            <label htmlFor={inputId} className="sr-only">
              Message the concierge
            </label>
            <input
              id={inputId}
              name="message"
              autoComplete="off"
              placeholder="Ask about services or booking…"
              className={inputClasses(false, false, true)}
            />
            <Button
              type="submit"
              variant="brand"
              size="md"
              disabled={typing}
              aria-label="Send message"
              className="size-10 shrink-0 p-0!"
            >
              <Icon name="arrow-up" weight="bold" className="size-5" />
            </Button>
          </div>
          <p className="text-xs text-subtle">
            AI replies may not be perfect. Nothing is booked until you confirm.
          </p>
        </form>
  
      </Modal>
      {/* kept outside the drawer: react bubbles a nested dialog's close and esc events to its parent */}
      <BookingConfirmationModal
        open={open && reviewDraft !== null}
        draft={reviewDraft}
        onClose={() => setReviewDraft(null)}
        onEdit={handleEdit}
        onConfirm={handleConfirm}
      />
      {routing ? <MascotLoadingDialog label="Taking you to log in…" /> : null}
    </>
  );
}
