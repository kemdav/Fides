import "server-only";
import type { AdminActor } from "@/lib/admin/identity";
import { ServiceError } from "@/lib/applications/errors";
import { logError } from "@/lib/log";
import { isMailConfigured } from "@/lib/mail/mailer";
import { createAdminClient, type AdminClient } from "@/lib/supabase/admin";
import { queueMail } from "@/features/notifications/service";
import { formatDay, formatMoney } from "@/features/tenants/model";
import { planCodeFrom, type Plan, type PlanList } from "./model";
import { callSavePlan, callSetPlanActive, countSubscribers, readBilledSubscribers, readTiers, savedPlan } from "./queries";
import type { PlanInput } from "./schema";

type Result = { message: string; warning?: string };

const ERRORS: Record<string, [message: string, status: number]> = {
  NAME_TAKEN: ["A plan with this name already exists.", 409],
  PLAN_NOT_FOUND: ["This plan no longer exists.", 404],
  LAST_PLAN: ["At least one plan has to stay available.", 409],
};

function planError(event: string, error: { message: string }): ServiceError {
  const known = ERRORS[error.message];
  if (known) return new ServiceError(known[0], known[1]);
  logError(event, error);
  return new ServiceError("Could not save the plan.", 500);
}

/** callers must have checked the admin first, as for every read here */
export async function loadPlans(): Promise<PlanList> {
  const admin = createAdminClient();
  const { tiers, features } = await readTiers(admin);
  const plans: Plan[] = await Promise.all(
    tiers.map(async (tier) => {
      const mine = new Map(features.filter((row) => row.tier_id === tier.id).map((row) => [row.feature_key, row]));
      return {
        code: tier.code,
        name: tier.name,
        eyebrow: tier.eyebrow,
        description: tier.description ?? "",
        features: tier.features,
        price: tier.price_cents / 100,
        staffLimit: mine.get("staff_accounts")?.limit_value ?? null,
        branchLimit: mine.get("branches")?.limit_value ?? null,
        appointmentLimit: mine.get("appointments_per_month")?.limit_value ?? null,
        customDomain: mine.get("custom_domain_qr")?.enabled ?? false,
        commissions: mine.get("reports_commissions")?.enabled ?? false,
        inventory: mine.get("inventory")?.enabled ?? false,
        active: tier.active,
        subscribers: await countSubscribers(admin, tier.id),
      };
    })
  );
  return { plans, mailConfigured: isMailConfigured() };
}

/** the new price starts with the next invoice, so subscribers are told beforehand */
async function announcePrice(admin: AdminClient, code: string, planName: string, oldPrice: number, newPrice: number): Promise<Result> {
  const { subscriptions, applications } = await readBilledSubscribers(admin, code);
  const subscriptionOf = new Map(subscriptions.map((row) => [row.tenant_id, row]));
  const stamp = Date.now();
  let queued = 0;
  let failed = 0;
  for (const app of applications) {
    if (!app.tenant_id) continue;
    const subscription = subscriptionOf.get(app.tenant_id);
    const next = subscription?.status === "trialing" ? subscription.trial_ends_at : subscription?.current_period_end;
    try {
      const added = await queueMail({
        tenantId: app.tenant_id,
        kind: "plan_price",
        key: `plan_price:${code}:${stamp}:${app.tenant_id}`,
        payload: {
          plan: planName,
          old_price: formatMoney(oldPrice),
          new_price: formatMoney(newPrice),
          from: next && Date.parse(next) > Date.now() ? formatDay(next) : null,
        },
      });
      if (added) queued += 1;
    } catch (error) {
      failed += 1;
      logError("plans.price-notice", error);
    }
  }
  return {
    message: queued
      ? `${queued} ${queued === 1 ? "subscriber is" : "subscribers are"} being told the new price starts with their next invoice.`
      : "The new price starts with each subscriber's next invoice.",
    warning: failed ? `${failed} price ${failed === 1 ? "notice" : "notices"} could not be queued.` : undefined,
  };
}

export async function savePlan(input: PlanInput, actor: AdminActor): Promise<Result> {
  const admin = createAdminClient();
  const newCode = input.code ? null : planCodeFrom(input.name);
  if (newCode === "") throw new ServiceError("Use letters or numbers in the plan name.", 400);

  const { data, error } = await callSavePlan(admin, input, newCode, actor);
  if (error) throw planError("plans.save", error);
  const saved = savedPlan.parse(data);

  if (!input.code) return { message: `${input.name} is now offered to new subscribers.` };
  const oldPrice = saved.old_price_cents === null ? input.price : saved.old_price_cents / 100;
  if (oldPrice === input.price) return { message: `${input.name} has been updated.` };

  // the plan is saved by now, so a failed notice must not look like a failed save
  try {
    const notice = await announcePrice(admin, saved.code, input.name, oldPrice, input.price);
    return { message: `${input.name} has been updated. ${notice.message}`, warning: notice.warning };
  } catch (noticeError) {
    logError("plans.price-notice", noticeError);
    return { message: `${input.name} has been updated.`, warning: "Subscribers could not be told about the new price." };
  }
}

export async function setPlanActive(code: string, active: boolean, actor: AdminActor): Promise<Result> {
  const { error } = await callSetPlanActive(createAdminClient(), code, active, actor);
  if (error) throw planError("plans.active", error);
  return {
    message: active ? "The plan is offered to new subscribers again." : "The plan is archived. Businesses already on it keep it.",
  };
}
