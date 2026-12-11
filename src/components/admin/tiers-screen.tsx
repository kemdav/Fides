"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { savePlanAction, setPlanActiveAction, type DecisionValue } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { limitLabel, subscribersLabel, type Plan, type PlanList } from "@/features/plans/model";
import type { ActionResult } from "@/lib/result";
import { Icon } from "./icon";
import { PageContent, PageHeading, StatusPill, Surface } from "./primitives";
import { ArchivePlanDialog, PlanFormDialog } from "./tier-dialogs";
import { Modal } from "@/components/ui/modal";
import { adminDialog, ResultDialog } from "./verification-dialogs";

type DialogState =
  | { type: "create" }
  | { type: "edit"; plan: Plan }
  | { type: "archive"; plan: Plan }
  | { type: "result"; title: string; message: string };

const peso = (price: number) => `₱${price.toLocaleString("en-PH")}`;

function entitlements(plan: Plan): string[] {
  return [
    limitLabel(plan.staffLimit, "staff member"),
    limitLabel(plan.branchLimit, "location"),
    limitLabel(plan.appointmentLimit, "booking a month", "bookings a month"),
    ...(plan.customDomain ? ["Custom domain"] : []),
    ...(plan.commissions ? ["Commission reports"] : []),
    ...(plan.inventory ? ["Inventory"] : []),
  ];
}

function PlanCard({ plan, children }: { plan: Plan; children: React.ReactNode }) {
  return (
    <article className="flex min-w-0 flex-col gap-3.5 rounded-[14px] border border-burnt bg-white p-5 shadow-card-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 break-words text-xs leading-[18px] text-muted">{plan.eyebrow || "PLAN"}</p>
        {plan.active ? null : <StatusPill tone="warning">Archived</StatusPill>}
      </div>
      <h2 className="break-words text-lg font-semibold leading-[27px]">{plan.name}</h2>
      <p className="text-[32px] font-semibold leading-[47px]">{peso(plan.price)}</p>
      <p className="text-sm leading-[21px] text-muted">per month · PHP</p>
      <p className="text-xs leading-[18px] text-muted">{subscribersLabel(plan.subscribers)}</p>
      <ul className="flex flex-col gap-3">
        {entitlements(plan).map((item) => (
          <li key={item} className="flex items-center gap-2 text-sm leading-[21px]">
            <Icon name="check" weight="bold" className="size-4 shrink-0 text-burnt" />
            {item}
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-wrap gap-2 pt-1">{children}</div>
    </article>
  );
}

function Comparison({ plans }: { plans: Plan[] }) {
  const rows: { label: string; value: (plan: Plan) => string }[] = [
    { label: "Monthly price", value: (plan) => peso(plan.price) },
    { label: "Staff members", value: (plan) => plan.staffLimit?.toLocaleString("en-PH") ?? "Unlimited" },
    { label: "Locations", value: (plan) => plan.branchLimit?.toLocaleString("en-PH") ?? "Unlimited" },
    { label: "Bookings a month", value: (plan) => plan.appointmentLimit?.toLocaleString("en-PH") ?? "Unlimited" },
    { label: "Custom domain", value: (plan) => (plan.customDomain ? "Included" : "—") },
    { label: "Commission reports", value: (plan) => (plan.commissions ? "Included" : "—") },
    { label: "Inventory", value: (plan) => (plan.inventory ? "Included" : "—") },
  ];
  const columns = { gridTemplateColumns: `minmax(140px,1.2fr) repeat(${plans.length}, minmax(110px,1fr))` };

  return (
    <Surface className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="text-lg font-semibold leading-[27px]">Compare entitlements</h2>
        <p className="text-xs leading-[18px] text-muted">Monthly plans · PHP</p>
      </div>

      {/* many plans scroll sideways inside the card, not the page */}
      <div className="hidden overflow-x-auto md:block">
        <div style={columns} className="grid gap-5 rounded-lg bg-mist px-3.5 py-[9px] text-sm font-semibold leading-[21px]">
          <p>Feature</p>
          {plans.map((plan) => (
            <p key={plan.code} className="truncate">
              {plan.name}
            </p>
          ))}
        </div>
        {rows.map((row) => (
          <div key={row.label} style={columns} className="grid gap-5 px-3.5 py-[9px] text-sm leading-[21px]">
            <p>{row.label}</p>
            {plans.map((plan) => (
              <p key={plan.code}>{row.value(plan)}</p>
            ))}
          </div>
        ))}
      </div>

      <dl className="flex flex-col gap-3 md:hidden">
        {rows.map((row) => (
          <div key={row.label} className="flex flex-col gap-1.5 rounded-lg bg-mist/60 p-3">
            <dt className="text-sm font-semibold leading-[21px]">{row.label}</dt>
            {plans.map((plan) => (
              <dd key={plan.code} className="flex justify-between gap-3 text-sm leading-[21px]">
                <span className="min-w-0 break-words text-muted">{plan.name}</span>
                <span>{row.value(plan)}</span>
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </Surface>
  );
}

export function TiersScreen({ data }: { data: PlanList }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const offered = data.plans.filter((plan) => plan.active);
  const archived = data.plans.filter((plan) => !plan.active);

  function open(next: DialogState) {
    setError(null);
    setDialog(next);
  }

  function close() {
    if (!busy) setDialog(null);
  }

  async function run(title: string, action: () => Promise<ActionResult<DecisionValue>>) {
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (!result.ok) {
        setError(result.error);
        setDialog((current) => current ?? { type: "result", title: "That did not work", message: result.error });
        return;
      }
      setDialog({ type: "result", title, message: [result.message, result.value.warning].filter(Boolean).join(" ") });
      router.refresh();
    } catch {
      const message = "The request did not finish. Check your connection, then reload to see whether it went through.";
      setError(message);
      setDialog((current) => current ?? { type: "result", title: "That did not work", message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageContent>
      <PageHeading
        eyebrow="PRODUCT & PRICING"
        title="Subscription tiers"
        description="Clear limits, predictable pricing, controlled changes."
        actions={
          <Button size="form" variant="secondary" onClick={() => open({ type: "create" })}>
            Create plan
          </Button>
        }
      />

      {data.mailConfigured ? null : (
        <p role="status" className="rounded-lg bg-warn-bg p-3 text-sm leading-[21px] text-warn-fg">
          Email is not set up on this server, so subscribers will not be told about price changes.
        </p>
      )}

      {offered.length === 0 ? (
        <Surface>
          <EmptyState title="No plans yet" description="Create one so businesses can sign up." />
        </Surface>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-[18px] md:grid-cols-2 xl:grid-cols-3">
          {offered.map((plan) => (
            <PlanCard key={plan.code} plan={plan}>
              <Button variant="secondary" size="xs" onClick={() => open({ type: "edit", plan })} aria-label={`Edit ${plan.name} plan`}>
                Edit plan
              </Button>
            </PlanCard>
          ))}
        </div>
      )}

      {offered.length ? <Comparison plans={offered} /> : null}

      {archived.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold leading-[27px]">Archived plans</h2>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-[18px] md:grid-cols-2 xl:grid-cols-3">
            {archived.map((plan) => (
              <PlanCard key={plan.code} plan={plan}>
                <Button
                  variant="secondary"
                  size="xs"
                  disabled={busy}
                  onClick={() => void run("Plan restored", () => setPlanActiveAction({ code: plan.code, active: true }))}
                >
                  Restore
                </Button>
                <Button variant="ghost" size="xs" onClick={() => open({ type: "edit", plan })} aria-label={`Edit ${plan.name} plan`}>
                  Edit
                </Button>
              </PlanCard>
            ))}
          </div>
        </section>
      ) : null}

      <Modal {...adminDialog} open={dialog !== null} onClose={close} size="form">
        {dialog?.type === "create" ? (
          <PlanFormDialog busy={busy} error={error} onClose={close} onSave={(input) => void run("Plan created", () => savePlanAction(input))} />
        ) : null}
        {dialog?.type === "edit" ? (
          <PlanFormDialog
            key={dialog.plan.code}
            plan={dialog.plan}
            busy={busy}
            error={error}
            onClose={close}
            onSave={(input) => void run("Plan saved", () => savePlanAction(input))}
            onArchive={dialog.plan.active ? () => open({ type: "archive", plan: dialog.plan }) : undefined}
          />
        ) : null}
        {dialog?.type === "archive" ? (
          <ArchivePlanDialog
            plan={dialog.plan}
            busy={busy}
            error={error}
            onCancel={close}
            onConfirm={() => void run("Plan archived", () => setPlanActiveAction({ code: dialog.plan.code, active: false }))}
          />
        ) : null}
        {dialog?.type === "result" ? <ResultDialog title={dialog.title} message={dialog.message} onDone={close} /> : null}
      </Modal>
    </PageContent>
  );
}
