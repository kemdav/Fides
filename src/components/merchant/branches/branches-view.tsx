"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { setBranchActiveAction } from "@/app/actions/branches";
import { PageHeading, StatusPill, Surface } from "@/components/admin/primitives";
import { MerchantSidebar } from "@/components/merchant/merchant-sidebar";
import { Button } from "@/components/ui";
import { allowanceLabel, type Branch, type BranchAllowance } from "@/features/branches/model";
import { BranchFormModal } from "./branch-form-modal";

export function BranchesView({
  tenantId,
  businessName,
  userName,
  userEmail,
  role,
  basePath,
  branches,
  allowance,
}: {
  tenantId: string;
  businessName: string;
  userName: string;
  userEmail: string;
  role: string;
  basePath: string;
  branches: Branch[];
  allowance: BranchAllowance;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<Branch | "new" | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const canManage = role === "owner" || role === "admin";
  const subscriptionHref = `${basePath}/dashboard/settings/subscription`;

  async function toggle(branch: Branch) {
    setBusyId(branch.id);
    const result = await setBranchActiveAction({ tenantId, id: branch.id, active: !branch.active });
    setBusyId(null);
    setNotice({ ok: result.ok, text: result.ok ? result.value.message : result.error });
    if (result.ok) router.refresh();
  }

  function saved(text: string) {
    setEditing(null);
    setNotice({ ok: true, text });
    router.refresh();
  }

  return (
    <div className="flex min-h-dvh flex-col bg-powder text-ink lg:h-dvh lg:flex-row lg:overflow-hidden">
      <MerchantSidebar businessName={businessName} userName={userName} userEmail={userEmail} userRole={role} basePath={basePath} />
      <div className="flex min-w-0 flex-1 flex-col lg:overflow-y-auto">
        <main className="flex w-full min-w-0 flex-1 flex-col gap-5 p-4 sm:p-6 lg:p-8">
          <PageHeading
            title="Branches"
            description="Add the locations you run. Staff, resources, hours and appointments belong to a branch, and customers choose one when they book."
            actions={
              canManage ? (
                <Button variant="brand" size="md" disabled={!allowance.canAdd} onClick={() => setEditing("new")}>
                  Add branch
                </Button>
              ) : undefined
            }
          />

          <Surface className="flex flex-col gap-3 rounded-xl border border-hairline p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">{allowanceLabel(allowance)}</p>
              {allowance.limit !== null ? <StatusPill tone={allowance.canAdd ? "info" : "warning"}>{allowance.canAdd ? "Within limit" : "Limit reached"}</StatusPill> : null}
            </div>
            {allowance.limit !== null ? (
              <div
                role="progressbar"
                aria-label="Branches used"
                aria-valuemin={0}
                aria-valuemax={allowance.limit}
                aria-valuenow={Math.min(allowance.used, allowance.limit)}
                className="h-2 w-full overflow-hidden rounded-full bg-mist"
              >
                <div className="h-full bg-burnt" style={{ width: `${Math.min(100, (allowance.used / Math.max(1, allowance.limit)) * 100)}%` }} />
              </div>
            ) : null}
            {!allowance.canAdd ? (
              <div className="flex flex-col gap-1 rounded-md bg-warn-bg p-3 text-sm text-warn-fg">
                <p>
                  {allowance.blockedReason === "not_in_plan"
                    ? "Your plan does not include multiple branches."
                    : "You have reached your plan’s branch limit."}{" "}
                  Upgrade your plan to add more branches.
                </p>
                <Link href={subscriptionHref} className="w-fit font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-burnt">
                  View plans
                </Link>
              </div>
            ) : null}
          </Surface>

          <div aria-live="polite">
            {notice ? (
              <p
                role={notice.ok ? "status" : "alert"}
                className={notice.ok ? "rounded-xl bg-wash px-4 py-3 text-sm font-medium text-success-deep" : "rounded-xl bg-danger-bg px-4 py-3 text-sm font-medium text-danger-dark"}
              >
                {notice.text}
              </p>
            ) : null}
          </div>

          <ul className="flex flex-col gap-3">
            {branches.map((branch) => (
              <li key={branch.id}>
                <Surface className="flex flex-col gap-3 rounded-xl border border-hairline sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">{branch.name}</p>
                      {branch.isDefault ? <StatusPill tone="info">Main</StatusPill> : null}
                      <StatusPill tone={branch.active ? "success" : "neutral"}>{branch.active ? "Active" : "Inactive"}</StatusPill>
                    </div>
                    {branch.address ? <p className="text-xs text-muted">{branch.address}</p> : null}
                    <p className="text-xs text-subtle">{[branch.phone, branch.email].filter(Boolean).join(" · ")}</p>
                  </div>
                  {canManage ? (
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => setEditing(branch)}>
                        Edit
                      </Button>
                      {branch.isDefault ? null : (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busyId === branch.id || (!branch.active && !allowance.canAdd)}
                          onClick={() => void toggle(branch)}
                        >
                          {branch.active ? "Deactivate" : "Activate"}
                        </Button>
                      )}
                    </div>
                  ) : null}
                </Surface>
              </li>
            ))}
          </ul>
        </main>
      </div>

      {editing ? (
        <BranchFormModal
          key={editing === "new" ? "new" : editing.id}
          tenantId={tenantId}
          branch={editing === "new" ? null : editing}
          open
          onClose={() => setEditing(null)}
          onSaved={saved}
        />
      ) : null}
    </div>
  );
}
