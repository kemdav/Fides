import { useId, useState } from "react";
import type { JSX } from "react";
import { useFormStatus } from "react-dom";
import { logout } from "@/app/actions/auth";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

function LogoutSubmit(): JSX.Element {
  const { pending } = useFormStatus();

  return (
    <Button variant="brand" type="submit" disabled={pending}>
      {pending ? "Logging out…" : "Log out"}
    </Button>
  );
}

export function MerchantSidebarLogout({ workspace }: { workspace: string }): JSX.Element {
  const [open, setOpen] = useState(false);
  const titleId = useId();

  return (
    <>
      <Button variant="ghost" aria-label="Log out" aria-haspopup="dialog" title="Log out"
        onClick={() => setOpen(true)} className="size-10 shrink-0 rounded-lg p-0! text-muted hover:text-burnt-dark">
        <Icon name="logout" className="size-5 -scale-x-100" />
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} labelledBy={titleId}
        title={<span id={titleId}>Log out of your workspace?</span>}>
        <form action={logout} className="flex justify-end gap-2">
          <input type="hidden" name="workspace" value={workspace} />
          <Button autoFocus variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <LogoutSubmit />
        </form>
      </Modal>
    </>
  );
}
