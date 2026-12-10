"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type JSX } from "react";
import { deleteMyAccountAction } from "@/app/actions/customer-account";
import { Surface } from "@/components/admin/primitives";
import { buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui";
import { Modal } from "@/components/ui/modal";
import { useTenant } from "@/providers/tenant-provider";

export function DeleteAccountCard(): JSX.Element {
  const { slug } = useTenant();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const close = (): void => {
    if (busy) return;
    setOpen(false);
    setPassword("");
    setError(null);
  };

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    const result = await deleteMyAccountAction({ password });
    if (!result.ok) {
      setError(result.error);
      setBusy(false);
      return;
    }
    router.replace(`/${slug}`);
    router.refresh();
  };

  return (
    <Surface className="border border-hairline">
      <h2 className="text-xl font-semibold">Delete account</h2>
      <p className="mt-2 text-sm leading-6 text-muted">
        Deleting your account removes your login and erases your personal details from every business you booked with. Their appointment and payment
        records are kept without your name or contact details. This cannot be undone.
      </p>
      <button type="button" onClick={() => setOpen(true)} className={buttonClasses({ variant: "danger", size: "sm", className: "mt-4" })}>
        Delete my account
      </button>

      {open ? (
        <Modal open onClose={close} labelledBy="delete-account-title" closeOnBackdrop unstyled className="w-[calc(100%-1rem)] max-w-[440px] overflow-visible rounded-2xl bg-white p-0 text-ink shadow-2xl">
          <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4 px-7 py-8">
            <h2 id="delete-account-title" className="text-xl font-semibold">
              Delete your account?
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              Enter your password to confirm. If you have upcoming bookings, cancel them first.
            </p>
            <div className="flex flex-col gap-2">
              <label htmlFor="delete-account-password" className="text-sm font-semibold text-ink">
                Password
              </label>
              <input
                id="delete-account-password"
                type="password"
                autoComplete="current-password"
                value={password}
                disabled={busy}
                onChange={(event) => setPassword(event.target.value)}
                className={inputClasses(Boolean(error))}
              />
              {error ? (
                <p role="alert" className="text-[13px] text-danger-text">
                  {error}
                </p>
              ) : null}
            </div>
            <div className="flex items-center justify-end gap-3">
              <button type="button" disabled={busy} onClick={close} className={buttonClasses({ variant: "outline", size: "sm" })}>
                Keep my account
              </button>
              <button type="submit" disabled={!password || busy} className={buttonClasses({ variant: "danger", size: "sm" })}>
                {busy ? "Deleting…" : "Delete account"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </Surface>
  );
}
