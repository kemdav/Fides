"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { enableCapabilityAction } from "@/app/actions/business-verification";
import { PageHeading, StatusPill, Surface } from "@/components/admin/primitives";
import { MerchantSidebar } from "@/components/merchant/merchant-sidebar";
import { Button } from "@/components/ui";
import { lockMessage, type GroupView } from "@/features/business-verification/model";
import { PrimaryVerificationDocuments } from "./primary-verification-documents";
import { VerificationDocumentRow } from "./verification-document-row";

export function LockedCapabilityNotice({ group }: { group: Pick<GroupView, "capability" | "missing"> }) {
  return (
    <div className="flex flex-col gap-1 rounded-md bg-warn-bg p-3 text-sm text-warn-fg">
      <p>{lockMessage(group)}</p>
    </div>
  );
}

export function BusinessVerificationView({
  tenantId,
  businessName,
  userName,
  userEmail,
  role,
  basePath,
  groups,
}: {
  tenantId: string;
  businessName: string;
  userName: string;
  userEmail: string;
  role: string;
  basePath: string;
  groups: GroupView[];
}) {
  const router = useRouter();
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [enabling, startEnable] = useTransition();
  const canManage = role === "owner" || role === "admin";

  function uploaded(text: string) {
    setNotice({ tone: "success", text });
    router.refresh();
  }

  function enable(capability: GroupView["code"]) {
    startEnable(async () => {
      const result = await enableCapabilityAction({ tenantId, capability });
      setNotice(result.ok ? { tone: "success", text: result.value.message } : { tone: "error", text: result.error });
      if (result.ok) router.refresh();
    });
  }

  return (
    <div className="flex min-h-dvh flex-col bg-powder text-ink lg:h-dvh lg:flex-row lg:overflow-hidden">
      <MerchantSidebar businessName={businessName} userName={userName} userEmail={userEmail} userRole={role} basePath={basePath} />
      <div className="flex min-w-0 flex-1 flex-col lg:overflow-y-auto">
        <main className="flex w-full min-w-0 flex-1 flex-col gap-5 p-4 sm:p-6 lg:p-8">
          <PageHeading
            title="Business Verification"
            description="Upload your compliance documents after onboarding. Each capability unlocks once every document in its group is approved."
          />
          {!canManage ? (
            <p className="rounded-xl border border-burnt/20 bg-white px-4 py-3 text-sm text-body">
              You have view-only access. Only the business owner or an admin can upload documents.
            </p>
          ) : null}
          <div aria-live="polite">
            {notice ? (
              <p
                role={notice.tone === "error" ? "alert" : "status"}
                className={
                  notice.tone === "error"
                    ? "rounded-xl border border-danger/30 bg-danger-bg px-4 py-3 text-sm font-medium text-danger-dark"
                    : "rounded-xl bg-wash px-4 py-3 text-sm font-medium text-success-deep"
                }
              >
                {notice.text}
              </p>
            ) : null}
          </div>

          <PrimaryVerificationDocuments showSamples={basePath === "/bella-vita"} />

          {groups.map((group) => (
            <Surface key={group.code} className="flex min-w-0 scroll-mt-6 flex-col gap-4 rounded-xl border border-hairline">
              <div id={group.code} className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <h2 className="font-display text-2xl text-ink">{group.title}</h2>
                  <p className="text-sm text-muted">Unlocks: {group.capability}</p>
                </div>
                <StatusPill tone={group.enabled ? "success" : group.unlocked ? "info" : "warning"}>
                  {group.enabled ? "Enabled" : group.unlocked ? "Unlocked" : "Locked"}
                </StatusPill>
              </div>

              {group.unlocked ? null : <LockedCapabilityNotice group={group} />}

              <ul className="@container flex min-w-0 flex-col divide-y divide-hairline">
                {group.documents.map((document) => (
                  <VerificationDocumentRow key={document.key} tenantId={tenantId} document={document} canManage={canManage} onUploaded={uploaded} />
                ))}
              </ul>

              {group.unlocked && !group.enabled && canManage ? (
                <div>
                  <Button variant="brand" size="md" disabled={enabling} onClick={() => enable(group.code)}>
                    {enabling ? "Enabling…" : `Enable ${group.capability.toLowerCase()}`}
                  </Button>
                </div>
              ) : null}
            </Surface>
          ))}
        </main>
      </div>
    </div>
  );
}
