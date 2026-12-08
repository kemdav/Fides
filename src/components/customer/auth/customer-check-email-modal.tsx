"use client";

import { useId, type ReactElement } from "react";
import { authButtonClass } from "@/components/auth/auth-ui";
import { Modal } from "@/components/ui";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type CustomerCheckEmailModalProps = {
  open: boolean;
  /** esc key; the parent decides what closing means */
  onClose: () => void;
  onBackToSignIn: () => void;
};

function CheckEmailModal({
  open,
  onClose,
  onBackToSignIn,
  message,
  messageClassName,
  action,
}: CustomerCheckEmailModalProps & {
  message: string;
  messageClassName: string;
  /** a next step shown above going back to sign in */
  action?: { label: string; onClick: () => void };
}): ReactElement {
  const titleId = useId();

  return (
    <Modal
      open={open}
      onClose={onClose}
      unstyled
      labelledBy={titleId}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(30rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-3">
          <h2 id={titleId} className="font-display text-2xl text-ink">
            Check your email
          </h2>
          <p className={cn("text-sm/6", messageClassName)}>{message}</p>
        </div>
        {action ? (
          <button type="button" onClick={action.onClick} className={authButtonClass}>
            {action.label}
          </button>
        ) : null}
        <button type="button" onClick={onBackToSignIn} className={action ? buttonClasses({ variant: "outline" }) : authButtonClass}>
          Back to sign in
        </button>
      </div>
    </Modal>
  );
}

/** customer / password reset confirmation */
export function CustomerPasswordResetSentModal(
  props: CustomerCheckEmailModalProps
): ReactElement {
  return (
    <CheckEmailModal
      {...props}
      message="If an account exists, we’ll send a password reset link. Check your inbox and spam folder."
      messageClassName="text-body"
    />
  );
}
<<<<<<< HEAD
=======

/** customer account / email verification confirmation */
export function CustomerVerificationSentModal(
  props: CustomerCheckEmailModalProps
): ReactElement {
  return (
    <CheckEmailModal
      {...props}
      message="Enter the six-digit code we emailed you to finish setting up your account."
      messageClassName="text-subtle"
      action={{ label: "Enter code", onClick: props.onClose }}
    />
  );
}
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
