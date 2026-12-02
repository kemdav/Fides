"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactElement } from "react";
import { Icon } from "@/components/admin/icon";
import { Button, buttonClasses, inputClasses, Modal } from "@/components/ui";
import { useTenant } from "@/providers/tenant-provider";
import { BookingConfirmationModal } from "./booking-confirmation-modal";
import {
  chooseDateMessage,
  chooseServiceMessage,
  chooseTimeMessage,
  detectIntent,
  fallbackMessage,
  formatMessageTime,
  greeting,
  hoursMessage,
  messageId,
  servicesMessage,
} from "./concierge-script";
import type {
  ConciergeBookingDraft,
  ConciergeMessage,
  ConciergeOption,
  ConciergeService,
} from "./concierge-types";

const REPLY_DELAY_MS = 600;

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
  const titleId = useId();
  const inputId = useId();
  const [messages, setMessages] = useState<ConciergeMessage[]>(() => [greeting(businessName)]);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState<Partial<ConciergeBookingDraft>>({});
  const [reviewDraft, setReviewDraft] = useState<ConciergeBookingDraft | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  // keep the newest message in view
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, typing]);

  function reply(next: ConciergeMessage): void {
    setTyping(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setTyping(false);
      setMessages((current) => [...current, { ...next, time: formatMessageTime(new Date()) }]);
    }, REPLY_DELAY_MS);
  }

  function say(text: string): void {
    setMessages((current) => [
      ...current,
      { id: messageId(), role: "user", text, time: formatMessageTime(new Date()) },
    ]);
  }

  function startBooking(): void {
    setDraft({});
    reply(chooseServiceMessage(services));
  }

  function handleOption(option: ConciergeOption): void {
    if (option.kind === "link" || typing) return;
    say(option.label);

    if (option.id === "book") return startBooking();
    if (option.id === "services") return reply(servicesMessage(services));
    if (option.id === "hours") {
      return reply(hoursMessage({ monFri: tenant.hours_mon_fri, sat: tenant.hours_sat, sun: tenant.hours_sun }));
    }

    // option ids are "<kind>:<value>"; the value itself may contain colons (times, links)
    const separator = option.id.indexOf(":");
    const kind = separator === -1 ? option.id : option.id.slice(0, separator);
    const value = separator === -1 ? "" : option.id.slice(separator + 1);
    if (kind === "service") {
      const service = services.find((item) => item.id === value);
      if (!service) return startBooking();
      setDraft({ service });
      return reply(chooseDateMessage(service));
    }
    if (kind === "date" && value) {
      setDraft((current) => ({ ...current, dateLabel: value }));
      return reply(chooseTimeMessage(value));
    }
    if (kind === "time" && value && draft.service && draft.dateLabel) {
      const complete: ConciergeBookingDraft = { service: draft.service, dateLabel: draft.dateLabel, time: value };
      setDraft(complete);
      return reply({
        id: messageId(),
        role: "assistant",
        text: "Here’s your booking. Review it and confirm when you’re ready.",
        draft: complete,
      });
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const form = event.currentTarget;
    const field = form.elements.namedItem("message");
    const text = field instanceof HTMLInputElement ? field.value.trim() : "";
    if (!text || typing) return;
    form.reset();
    say(text);

    const intent = detectIntent(text);
    if (intent === "book") return startBooking();
    if (intent === "services") return reply(servicesMessage(services));
    if (intent === "hours") {
      return reply(hoursMessage({ monFri: tenant.hours_mon_fri, sat: tenant.hours_sat, sun: tenant.hours_sun }));
    }
    // todo(ai-concierge): send free text to the concierge backend
    reply(fallbackMessage(businessName, contactHref));
  }

  function handleConfirm(): void {
    if (!reviewDraft) return;
    const confirmed = reviewDraft;
    setReviewDraft(null);
    // todo(ai-concierge): create the booking through the backend. until then the
    // customer finishes on the booking page with the service preselected.
    reply({
      id: messageId(),
      role: "assistant",
      text: `You’re almost done! Continue to the booking page to finish booking ${confirmed.service.name} on ${confirmed.dateLabel} at ${confirmed.time}.`,
      options: [{ kind: "link", id: "continue", label: "Continue booking", href: confirmed.service.bookHref }],
    });
  }

  function handleEdit(): void {
    setReviewDraft(null);
    reply({ ...chooseServiceMessage(services), text: "No problem. Which service would you like?" });
  }

  const lastMessage = messages[messages.length - 1];
  const conciergeAvatar = (
    <span aria-hidden className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-burnt/10 text-burnt">
      <Icon name="bot" weight="medium" className="size-4" />
    </span>
  );

  return (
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
                  <div className="flex flex-wrap gap-2">
                    {chipOptions.map((option) =>
                      option.kind === "link" ? (
                        <Link
                          key={option.id}
                          href={option.href}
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
                          className={buttonClasses({ variant: "brand-outline", size: "sm", className: "rounded-full! bg-white" })}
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

      <BookingConfirmationModal
        open={reviewDraft !== null}
        draft={reviewDraft}
        onClose={() => setReviewDraft(null)}
        onEdit={handleEdit}
        onConfirm={handleConfirm}
      />
    </Modal>
  );
}
