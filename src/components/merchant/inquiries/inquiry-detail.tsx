import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { StatusPill } from "@/components/admin/primitives";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/utils";
import type { Inquiry } from "./inquiry-fixtures";
import { InquiryTimestamp } from "./inquiry-row";

function InquiryContact({ email, phone, subject }: Pick<Inquiry, "email" | "phone" | "subject">): JSX.Element {
  const [feedback, setFeedback] = useState<{ message: string; copied: boolean } | null>(null);
  const contacts = [
    {
      label: "Email",
      value: email,
      href: email ? `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`Re: ${subject}`)}` : undefined,
    },
    { label: "Phone", value: phone, href: phone ? `tel:${phone.replace(/\s/g, "")}` : undefined },
  ];

  useEffect(() => {
    if (!feedback) return;
    const timeout = window.setTimeout(() => setFeedback(null), 3200);
    return () => window.clearTimeout(timeout);
  }, [feedback]);

  async function copy(value: string, label: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback({ message: `${label} copied to clipboard`, copied: true });
    } catch {
      setFeedback({ message: `Couldn’t copy the ${label.toLowerCase()}.`, copied: false });
    }
  }

  return (
    <>
      <dl className="grid gap-2 sm:grid-cols-2">
        {contacts.map(({ label, value, href }) => (
          <div key={label} className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-hairline px-3 py-2">
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-muted">{label}</dt>
              <dd className="mt-0.5 break-words text-sm">
                {href ? (
                  <a href={href} className="rounded-sm font-semibold text-burnt-dark underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-focus">
                    {value}
                  </a>
                ) : "Not provided"}
              </dd>
            </div>
            {value && (
              <Button
                variant="ghost"
                className="w-10 shrink-0 px-0! text-muted"
                aria-label={`Copy ${label.toLowerCase()}`}
                onClick={() => void copy(value, label)}
              >
                <Icon name="copy" className="size-4" />
              </Button>
            )}
          </div>
        ))}
      </dl>
      <div role="status" aria-atomic="true" className="pointer-events-none relative z-10 h-0">
        {feedback && (
          <p className={cn(
            "absolute right-0 top-0 rounded-lg px-4 py-3 text-sm font-semibold shadow-popover",
            feedback.copied ? "bg-ink text-white" : "bg-danger-bg text-danger-dark",
          )}>
            {feedback.message}
          </p>
        )}
      </div>
    </>
  );
}

function InquiryNoteField({
  inquiryId,
  initialNote,
  onSaveNote,
}: {
  inquiryId: string;
  initialNote: string;
  onSaveNote: (id: string, note: string) => Promise<{ ok: true } | { ok: false; error: string }>;
}): JSX.Element {
  const noteId = useId();
  const [draft, setDraft] = useState(initialNote);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState("");
  const lastSavedRef = useRef(initialNote);

  const persist = useCallback(async (value: string): Promise<void> => {
    if (value === lastSavedRef.current) return;
    setSaveState("saving");
    setSaveError("");
    const result = await onSaveNote(inquiryId, value);
    if (result.ok) {
      lastSavedRef.current = value;
      setSaveState("saved");
    } else {
      setSaveState("error");
      setSaveError(result.error);
    }
  }, [inquiryId, onSaveNote]);

  useEffect(() => {
    if (draft === lastSavedRef.current) return;
    const timer = window.setTimeout(() => {
      void persist(draft);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [draft, persist]);

  const statusText =
    saveState === "saving"
      ? "Saving note…"
      : saveState === "saved"
        ? "Saved to workspace."
        : saveState === "error"
          ? saveError
          : "Saved automatically to this workspace.";

  return (
    <div>
      <label htmlFor={noteId} className="block text-sm font-semibold">
        Internal note <span className="text-xs font-normal text-muted">(optional)</span>
      </label>
      <textarea
        id={noteId}
        rows={2}
        className={cn(inputClasses(false, true), "mt-1 block")}
        value={draft}
        maxLength={2000}
        onChange={(event) => {
          setDraft(event.currentTarget.value);
          if (saveState === "saved" || saveState === "error") setSaveState("idle");
        }}
        onBlur={() => void persist(draft)}
        aria-describedby={`${noteId}-help`}
      />
      <p
        id={`${noteId}-help`}
        role={saveState === "error" ? "alert" : "status"}
        className={cn("mt-1 text-xs", saveState === "error" ? "text-danger-dark" : "text-muted")}
      >
        {statusText}
      </p>
    </div>
  );
}

export function InquiryDetail({
  inquiry,
  onClose,
  onToggleResolution,
  onSaveNote,
}: {
  inquiry: Inquiry | undefined;
  onClose: () => void;
  onToggleResolution: (inquiry: Inquiry) => void;
  onSaveNote: (id: string, note: string) => Promise<{ ok: true } | { ok: false; error: string }>;
}): JSX.Element {
  const titleId = useId();
  const resolved = inquiry?.status === "Resolved";

  return (
    <Modal
      open={Boolean(inquiry)}
      onClose={onClose}
      labelledBy={titleId}
      closeOnBackdrop
      unstyled
      className="max-h-[calc(100dvh-2rem)] w-[min(37rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-hairline bg-white p-4 text-ink shadow-lg sm:p-6"
    >
      {inquiry && (
        <div className="flex flex-col gap-4">
          <header className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id={titleId} className="break-words font-display text-2xl leading-tight">{inquiry.subject}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <p className="min-w-0 break-words text-sm font-semibold">{inquiry.sender}</p>
                <span role="status" aria-atomic="true">
                  <StatusPill
                    tone={resolved ? "success" : "neutral"}
                    className={cn("rounded-full! py-0.5!", inquiry.status === "Unread" && "bg-brand-tint! text-burnt-dark!")}
                  >
                    {inquiry.status}
                  </StatusPill>
                </span>
              </div>
              <p className="mt-0.5 text-xs leading-5 text-muted">
                <InquiryTimestamp receivedAt={inquiry.receivedAt} /> Manila (UTC+8)
              </p>
            </div>
            <Button variant="ghost" className="w-10 shrink-0 px-0!" aria-label="Close inquiry" onClick={onClose}>
              <Icon name="close" className="size-5" />
            </Button>
          </header>

          <InquiryContact key={inquiry.id} email={inquiry.email} phone={inquiry.phone} subject={inquiry.subject} />

          <section className="rounded-lg border border-hairline bg-powder/60 p-4">
            <h3 className="text-xs font-semibold text-muted">Message</h3>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-body">{inquiry.message}</p>
          </section>

          <InquiryNoteField key={`note:${inquiry.id}`} inquiryId={inquiry.id} initialNote={inquiry.note} onSaveNote={onSaveNote} />

          <footer className="flex flex-wrap justify-end gap-2 border-t border-hairline pt-4">
            <Button variant="outline" onClick={onClose}>Close</Button>
            <Button variant="brand" onClick={() => onToggleResolution(inquiry)}>
              {resolved ? "Reopen" : "Mark Resolved"}
            </Button>
          </footer>
        </div>
      )}
    </Modal>
  );
}
