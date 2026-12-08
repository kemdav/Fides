import { useId, useState } from "react";
import type { JSX } from "react";
import { useFormStatus } from "react-dom";
import { logout } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { DashboardSidebarLogoutButton } from "@/components/ui/dashboard-sidebar-footer";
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
      <DashboardSidebarLogoutButton onClick={() => setOpen(true)} />
      <Modal open={open} onClose={() => setOpen(false)} labelledBy={titleId}
        title={<span id={titleId}>Log Out of Your Workspace?</span>}>
        <form action={logout} className="flex justify-end gap-2">
          <input type="hidden" name="workspace" value={workspace} />
          <Button autoFocus variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <LogoutSubmit />
        </form>
      </Modal>
    </>
  );
}
