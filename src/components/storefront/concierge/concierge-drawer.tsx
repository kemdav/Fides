"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactElement } from "react";
import { loadConciergeContextAction, sendConciergeMessageAction } from "@/app/actions/concierge";
import { Icon } from "@/components/admin/icon";
import { Button, buttonClasses, inputClasses, Modal } from "@/components/ui";
import { CONCIERGE_MAX_MESSAGE_LENGTH } from "@/features/concierge/schema";
import type {
  ConciergeBookingConfirmationView,
  ConciergeBookingDraftView,
  ConciergeContactPrefillView,
  ConciergeDraftStateView,
  ConciergeOptionView,
} from "@/features/concierge/types";
import { CONNECTION_LOST } from "@/lib/connection";
import { useTenant } from "@/providers/tenant-provider";
import { BookingConfirmationModal } from "./booking-confirmation-modal";
import {
  buildConciergeHistory,
  buildConfirmedChatText,
  formatMessageTime,
  nextMessageId,
  requestedStaffId,
  type ConciergeChatMessage,
} from "./concierge-types";

const MAIN_MENU_IDS = new Set(["book", "services", "hours", "location"]);

type ContextStatus = "loading" | "ready" | "disabled" | "error";

export type ConciergeDrawerProps = {
  open: boolean;
  /** when the drawer was first opened; shown as the greeting's time */
  openedAt?: string;
  onClose: () => void;
  businessName: string;
};

type LoadedContextOutcome =
  | { status: "ready"; signedInContact: ConciergeContactPrefillView | null; greeting: ConciergeChatMessage }
  | { status: "disabled" }
  | { status: "error"; message: string };

async function fetchConciergeContext(slug: string, openedAt?: string): Promise<LoadedContextOutcome> {
  try {
    const result = await loadConciergeContextAction({ slug });
    if (!result.ok) return { status: "error", message: result.error };
    if (!result.value.enabled) return { status: "disabled" };
    return {
      status: "ready",
      signedInContact: result.value.signedInContact,
      greeting: {
        id: "greeting",
        role: "assistant",
        text: result.value.greeting.text,
        options: result.value.greeting.options,
        time: openedAt ?? formatMessageTime(new Date()),
      },
    };
  } catch {
    return { status: "error", message: CONNECTION_LOST };
  }
}

export function ConciergeDrawer({
  open,
  openedAt,
  onClose,
  businessName,
}: ConciergeDrawerProps): ReactElement {
  const tenant = useTenant();
  const titleId = useId();
  const inputId = useId();

  // shortcut: concierge uses tenant-wide/default availability without a branch picker, upgrade if multi-branch stores ask for branch selection in chat
  const [contextStatus, setContextStatus] = useState<ContextStatus>("loading");
  const [contextError, setContextError] = useState<string | null>(null);
  const [signedInContact, setSignedInContact] = useState<ConciergeContactPrefillView | null>(null);
  const [greetingOptions, setGreetingOptions] = useState<ConciergeOptionView[]>([]);
  const [messages, setMessages] = useState<ConciergeChatMessage[]>([]);
  const [draft, setDraft] = useState<ConciergeDraftStateView>({});
  const [pending, setPending] = useState(false);
  const [turnError, setTurnError] = useState<string | null>(null);
  const [reviewDraft, setReviewDraft] = useState<ConciergeBookingDraftView | null>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hasLoadedRef = useRef(false);

  function applyContextOutcome(outcome: LoadedContextOutcome): void {
    if (outcome.status === "error") {
      setContextError(outcome.message);
      setContextStatus("error");
      return;
    }
    if (outcome.status === "disabled") {
      setContextStatus("disabled");
      return;
    }
    setSignedInContact(outcome.signedInContact);
    setGreetingOptions(outcome.greeting.options ?? []);
    setMessages([outcome.greeting]);
    setContextStatus("ready");
  }

  useEffect(() => {
    if (!open || hasLoadedRef.current) return;
    hasLoadedRef.current = true;
    let cancelled = false;
    let settled = false;

    void fetchConciergeContext(tenant.slug, openedAt).then((outcome) => {
      if (cancelled) return;
      settled = true;
      applyContextOutcome(outcome);
    });

    return () => {
      cancelled = true;
      // allow React Strict Mode remount to re-run the initial context load
      if (!settled) hasLoadedRef.current = false;
    };
  }, [open, openedAt, tenant.slug]);

  // keep the newest message in view, also when reopening (a hidden list cannot scroll)
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, pending, contextStatus, open]);

  async function retryLoadContext(): Promise<void> {
    setContextStatus("loading");
    setContextError(null);
    applyContextOutcome(await fetchConciergeContext(tenant.slug, openedAt));
  }

  async function sendTurn(params: {
    displayText: string;
    message?: string;
    optionId?: string;
  }): Promise<void> {
    if (pending || contextStatus !== "ready") return;
    const history = buildConciergeHistory(messages);
    const userMessage: ConciergeChatMessage = {
      id: nextMessageId(),
      role: "user",
      text: params.displayText,
      time: formatMessageTime(new Date()),
    };

    setTurnError(null);
    setMessages((current) => [...current, userMessage]);
    setPending(true);

    const restoreOnFailure = (errorMessage: string): void => {
      setMessages((current) => current.filter((item) => item.id !== userMessage.id));
      if (params.message && inputRef.current && !inputRef.current.value) {
        inputRef.current.value = params.message;
      }
      setTurnError(errorMessage);
    };

    try {
      const result = await sendConciergeMessageAction({
        slug: tenant.slug,
        ...(params.message ? { message: params.message } : {}),
        ...(params.optionId ? { optionId: params.optionId } : {}),
        history,
        draft,
      });
      if (!result.ok) {
        restoreOnFailure(result.error);
        return;
      }
      setDraft(result.value.draft);
      setMessages((current) => [
        ...current,
        {
          id: nextMessageId(),
          role: "assistant",
          text: result.value.message.text,
          options: result.value.message.options,
          draft: result.value.message.draft,
          time: formatMessageTime(new Date()),
        },
      ]);
      if (result.value.review) {
        setReviewDraft(result.value.review);
      }
    } catch {
      restoreOnFailure(CONNECTION_LOST);
    } finally {
      setPending(false);
    }
  }

  function handleOption(option: ConciergeOptionView): void {
    if (option.kind === "link" || pending || contextStatus !== "ready") return;
    void sendTurn({ displayText: option.label, optionId: option.id });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const text = inputRef.current?.value.trim() ?? "";
    if (!text || pending || contextStatus !== "ready") return;
    event.currentTarget.reset();
    void sendTurn({ displayText: text, message: text });
  }

  function handleEdit(): void {
    setReviewDraft(null);
    void sendTurn({ displayText: "Edit details", optionId: "edit" });
  }

  function handleSelectAlternative(option: ConciergeOptionView): void {
    setReviewDraft(null);
    if (option.kind === "reply") {
      void sendTurn({ displayText: option.label, optionId: option.id });
    }
  }

  function handleBookingConfirmed(confirmation: ConciergeBookingConfirmationView): void {
    setDraft({});
    setMessages((current) => [
      ...current,
      {
        id: nextMessageId(),
        role: "assistant",
        text: buildConfirmedChatText(confirmation),
        options: greetingOptions.length > 0 ? greetingOptions : undefined,
        time: formatMessageTime(new Date()),
      },
    ]);
  }

  const lastMessage = messages[messages.length - 1];
  const composerDisabled = pending || contextStatus !== "ready";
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
            <p className="text-xs text-subtle">AI assistant · live availability</p>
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
          {contextStatus === "error" ? (
            <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-danger/30 bg-danger-bg p-4">
              <p className="text-sm text-danger-text">{contextError ?? "Unable to load the AI concierge right now."}</p>
              <Button variant="brand" size="sm" onClick={() => void retryLoadContext()} className="self-start">
                Try again
              </Button>
            </div>
          ) : contextStatus === "disabled" ? (
            <div className="rounded-2xl border border-hairline bg-white p-4 text-sm text-body">
              The AI concierge is currently disabled for {businessName}.
            </div>
          ) : null}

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
                        <li className="flex items-center gap-2">
                          <Icon name="user" className="size-4 text-subtle" /> {message.draft.staffName}
                        </li>
                        {message.draft.branchName ? (
                          <li className="flex items-center gap-2">
                            <Icon name="buildings" className="size-4 text-subtle" /> {message.draft.branchName}
                          </li>
                        ) : null}
                      </ul>
                      <p className="text-sm font-semibold text-ink">{message.draft.totalPrice}</p>
                      {isLatest ? (
                        <Button
                          variant="brand"
                          size="dialog"
                          disabled={pending}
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
                          disabled={composerDisabled}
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
                            disabled={composerDisabled}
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

          {pending || contextStatus === "loading" ? (
            <div className="concierge-msg-in flex items-start gap-2">
              {conciergeAvatar}
              <p
                className="flex items-center gap-1 rounded-2xl rounded-tl-md border border-hairline bg-white px-4 py-3.5"
                aria-label={contextStatus === "loading" ? "Loading concierge" : "Concierge is typing"}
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
          {turnError ? (
            <p role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-xs text-danger-text">
              {turnError}
            </p>
          ) : null}
          <div className="flex items-center gap-2">
            <label htmlFor={inputId} className="sr-only">
              Message the concierge
            </label>
            <input
              ref={inputRef}
              id={inputId}
              name="message"
              autoComplete="off"
              maxLength={CONCIERGE_MAX_MESSAGE_LENGTH}
              disabled={composerDisabled}
              placeholder="Ask about services or booking…"
              className={inputClasses(false, false, true)}
            />
            <Button
              type="submit"
              variant="brand"
              size="md"
              disabled={composerDisabled}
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
      {reviewDraft ? (
        <BookingConfirmationModal
          key={`${reviewDraft.service.id}:${reviewDraft.startsAt}`}
          open={open}
          slug={tenant.slug}
          draft={reviewDraft}
          staffId={requestedStaffId(draft)}
          signedInContact={signedInContact}
          onClose={() => setReviewDraft(null)}
          onEdit={handleEdit}
          onSelectAlternative={handleSelectAlternative}
          onConfirmed={handleBookingConfirmed}
        />
      ) : null}
    </>
  );
}
