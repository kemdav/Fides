"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { useFormStatus } from "react-dom";
import { adminLogout } from "@/app/actions/admin-auth";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { getInitials } from "@/lib/utils";
import { Icon } from "./icon";

type AdminIdentity = {
  name: string;
  role: string;
};

function LogoutSubmit() {
  const { pending } = useFormStatus();
  return (
    <Button variant="brand" type="submit" disabled={pending}>
      {pending ? "Logging out…" : "Log out"}
    </Button>
  );
}

function AdminLogout() {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  return (
    <>
      <Button
        variant="ghost"
        aria-label="Log out"
        aria-haspopup="dialog"
        title="Log out"
        onClick={() => setOpen(true)}
        className="size-10 shrink-0 rounded-lg p-0! text-muted hover:text-burnt-dark"
      >
        <Icon name="logout" weight="fill" className="size-5 -scale-x-100" />
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} labelledBy={titleId} title={<span id={titleId}>Log out of the admin portal?</span>}>
        <form action={adminLogout} className="flex justify-end gap-2">
          <Button autoFocus variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <LogoutSubmit />
        </form>
      </Modal>
    </>
  );
}

/** the signed-in admin and the way out, laid out like the merchant sidebar */
export function AdminAccount({ identity, onNavigate }: { identity: AdminIdentity; onNavigate?: () => void }) {
  return (
    <div className="flex items-center gap-1">
      <Link
        href="/admin/account"
        onClick={onNavigate}
        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40"
      >
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-burnt text-sm font-semibold text-on-burnt">
          {getInitials(identity.name)}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{identity.name}</span>
          <span className="block truncate text-xs text-muted">{identity.role}</span>
        </span>
      </Link>
      <AdminLogout />
    </div>
  );
}
