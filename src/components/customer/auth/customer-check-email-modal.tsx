"use client";

import { useId, type ReactElement } from "react";
import { authButtonClass } from "@/components/auth/auth-ui";
import { Modal } from "@/components/ui";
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
}: CustomerCheckEmailModalProps & {
  message: string;
  messageClassName: string;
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
          <h2 id={titleId} className="font-display text-2xl text-ink sm:text-[28px]">
            Check your email
          </h2>
          <p className={cn("text-sm/6", messageClassName)}>{message}</p>
        </div>
        <button type="button" onClick={onBackToSignIn} className={authButtonClass}>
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

/** customer account / email verification confirmation */
export function CustomerVerificationSentModal(
  props: CustomerCheckEmailModalProps
): ReactElement {
  return (
    <CheckEmailModal
      {...props}
      message="Follow the verification link in your email to finish setting up your account."
      messageClassName="text-subtle"
    />
  );
}
