"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { SUSPENDED_MESSAGE } from "@/lib/merchant/tenant-status";
import { categoryMutationSchema, changeCategory, saveService, saveServiceSchema } from "@/features/services";
import {
  catalogItemSchema,
  catalogStatusSchema,
  createAddonSchema,
  createPackageSchema,
  updateAddonSchema,
  updatePackageSchema,
} from "@/features/services/schema";
import { dbErrorMessage } from "@/lib/db-errors";
import { safely } from "@/lib/safe-action";
import { firstIssue } from "@/lib/validations/fields";
import { removePhoto } from "@/features/services/queries";
import type { SavedService } from "@/features/services";
import { fail } from "@/lib/result";
import type { ActionResult as CatalogResult } from "@/lib/result";
import type {
  ActionResult,
  CreateAddonInput,
  CreatePackageInput,
  UpdateAddonInput,
  UpdatePackageInput,
} from "@/types/services";

/**
 * Revalidates merchant dashboard and public storefront paths.
 */
async function revalidateServicePaths(tenantSlug?: string) {
  if (tenantSlug) {
    revalidatePath(`/${tenantSlug}`, "page");
    revalidatePath(`/${tenantSlug}/services`, "page");
    revalidatePath(`/${tenantSlug}/dashboard`, "layout");
    revalidatePath(`/${tenantSlug}/dashboard/services`, "page");
  }
  revalidatePath("/[slug]", "page");
  revalidatePath("/[slug]/services", "page");
  revalidatePath("/[slug]/book", "page");
  revalidatePath("/[slug]/dashboard/services", "page");
  revalidatePath("/[slug]/dashboard", "layout");
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const suffix = Math.random().toString(36).substring(2, 7);
  return `${base || "service"}-${suffix}`;
}

/**
 * Verifies that the authenticated user is an owner, admin, or platform admin of the given tenant.
 */
async function verifyMerchantPermission(tenantId: string) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { authorized: false, error: "Authentication required.", supabase, user: null, slug: undefined };
  }

  // Fetch tenant info to resolve slug and status
  const { data: tenant } = await supabase
    .from("tenants")
    .select("id, slug, status")
    .eq("id", tenantId)
    .single();

  if (!tenant) {
    return { authorized: false, error: "Tenant not found.", supabase, user, slug: undefined };
  }
  if (tenant.status === "suspended" || tenant.status === "archived") {
    return { authorized: false, error: SUSPENDED_MESSAGE, supabase, user, slug: tenant.slug };
  }

  // Check profile role & tenant membership
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, tenant_id")
    .eq("id", user.id)
    .maybeSingle();

  const { data: membership } = await supabase
    .from("tenant_memberships")
    .select("role")
    .eq("tenant_id", tenantId)
    .eq("profile_id", user.id)
    .maybeSingle();

  const isOwnerOrAdmin =
    membership && ["owner", "admin"].includes(membership.role);
  const isDirectProfileOwner =
    profile?.tenant_id === tenantId &&
    ["owner", "admin"].includes(profile.role || "");

  if (!isOwnerOrAdmin && !isDirectProfileOwner) {
    return { authorized: false, error: "Unauthorized. Merchant admin privileges required.", supabase, user, slug: tenant.slug };
  }

  return { authorized: true, error: null, supabase, user, slug: tenant.slug };
}

// ─────────────────────────────────────────────────────────────────────────────
// Service CRUD Actions
// ─────────────────────────────────────────────────────────────────────────────

function readSaveServicePayload(raw: unknown): unknown {
  if (!(raw instanceof FormData)) return raw;
  const idValue = String(raw.get("id") ?? "").trim();
  const categoryValue = String(raw.get("categoryId") ?? "").trim();
  const photoMode = String(raw.get("photoMode") ?? "keep");
  const photoEntry = raw.get("photo");
  const photo =
    photoMode === "replace" && photoEntry instanceof File && photoEntry.size > 0
      ? photoEntry
      : undefined;

  return {
    tenantId: String(raw.get("tenantId") ?? "").trim(),
    ...(idValue ? { id: idValue } : {}),
    name: String(raw.get("name") ?? ""),
    description: String(raw.get("description") ?? ""),
    durationMinutes: Number(raw.get("durationMinutes")),
    bufferMinutes: Number(raw.get("bufferMinutes") ?? 0),
    priceCents: Number(raw.get("priceCents")),
    categoryId: categoryValue || null,
    active: raw.get("active") === "true",
    featured: raw.get("featured") === "true",
    staffIds: raw.getAll("staffIds").map(String),
    photo,
  };
}

export async function saveServiceAction(raw: unknown): Promise<CatalogResult<SavedService>> {
  const parsed = saveServiceSchema.safeParse(readSaveServicePayload(raw));
  if (!parsed.success) return fail("VALIDATION", parsed.error.issues[0]?.message ?? "Check the service details.");

  const supabase = await createClient();
  const access = await resolveTenantAccess(supabase, parsed.data.tenantId);
  if (!access || !["owner", "admin"].includes(access.role)) return fail("FORBIDDEN", "Merchant admin access is required.");

  const result = await safely<CatalogResult<SavedService>>("services.save", fail("INTERNAL", "Could not save the service. Try again."), () =>
    saveService(supabase, { ...parsed.data, tenantId: access.tenantId }),
  );
  if (result.ok) {
    const { data: tenant } = await supabase.from("tenants").select("slug").eq("id", access.tenantId).maybeSingle();
    await revalidateServicePaths(tenant?.slug);
  }
  return result;
}

export async function changeServiceCategoryAction(raw: unknown): Promise<CatalogResult<void>> {
  const parsed = categoryMutationSchema.safeParse(raw);
  if (!parsed.success) return fail("VALIDATION", parsed.error.issues[0]?.message ?? "Check the category details.");

  const supabase = await createClient();
  const access = await resolveTenantAccess(supabase, parsed.data.tenantId);
  if (!access || !["owner", "admin"].includes(access.role)) return fail("FORBIDDEN", "Merchant admin access is required.");

  const result = await safely<CatalogResult<void>>("services.category", fail("INTERNAL", "Could not save the category. Try again."), () =>
    changeCategory(supabase, { ...parsed.data, tenantId: access.tenantId }),
  );
  if (result.ok || ((parsed.data.operation === "reorder" || parsed.data.operation === "saveChanges") && result.code === "CONFLICT")) {
    await revalidateServicePaths();
  }
  return result;
}

type Db = Awaited<ReturnType<typeof createClient>>;

const FAILED = "Something went wrong. Please try again.";

/** validates the input, checks the caller may manage that business, then runs the change */
async function guarded<I extends { tenantId: string }, T = unknown>(
  scope: string,
  schema: z.ZodType<I>,
  raw: unknown,
  work: (input: I, db: Db, slug: string | undefined) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
  return safely<ActionResult<T>>(scope, { success: false, error: FAILED }, async () => {
    const check = await verifyMerchantPermission(parsed.data.tenantId);
    if (!check.authorized) return { success: false, error: check.error || "Unauthorized" };
    return work(parsed.data, check.supabase, check.slug);
  });
}

type CatalogTable = "services" | "packages" | "service_addons";
type RowChange = { active: boolean; is_archived?: boolean };

/** one update on a catalog row of this business, reporting when the row is gone */
async function changeRow<I extends { tenantId: string; id: string }>(
  scope: string,
  table: CatalogTable,
  schema: z.ZodType<I>,
  raw: unknown,
  change: (input: I) => RowChange,
  messages: { done: (input: I) => string; failed: string },
): Promise<ActionResult> {
  return guarded(scope, schema, raw, async (input, db, slug) => {
    const { data, error } = await db
      .from(table)
      .update({ ...change(input), updated_at: new Date().toISOString() })
      .eq("id", input.id)
      .eq("tenant_id", input.tenantId)
      .select("id")
      .maybeSingle();
    if (error || !data) return { success: false, error: dbErrorMessage(scope, error, messages.failed) };
    await revalidateServicePaths(slug);
    return { success: true, message: messages.done(input) };
  });
}

async function deleteRow(scope: string, table: "packages" | "service_addons", raw: unknown, messages: { done: string; failed: string }): Promise<ActionResult> {
  return guarded(scope, catalogItemSchema, raw, async (input, db, slug) => {
    const { data, error } = await db.from(table).delete().eq("id", input.id).eq("tenant_id", input.tenantId).select("id").maybeSingle();
    if (error || !data) return { success: false, error: dbErrorMessage(scope, error, messages.failed) };
    await revalidateServicePaths(slug);
    return { success: true, message: messages.done };
  });
}

const archived = (): RowChange => ({ is_archived: true, active: false });
const restored = (): RowChange => ({ is_archived: false, active: true });
const toggled = ({ active }: { active: boolean }): RowChange => ({ active });

export async function toggleServiceStatusAction(serviceId: string, tenantId: string, active: boolean): Promise<ActionResult> {
  return changeRow("services.toggle", "services", catalogStatusSchema, { id: serviceId, tenantId, active }, toggled, {
    done: (input) => (input.active ? "Service activated and visible to clients." : "Service deactivated."),
    failed: "Failed to update service status.",
  });
}

export async function archiveServiceAction(serviceId: string, tenantId: string): Promise<ActionResult> {
  return changeRow("services.archive", "services", catalogItemSchema, { id: serviceId, tenantId }, archived, {
    done: () => "Service archived successfully.",
    failed: "Failed to archive service.",
  });
}

export async function unarchiveServiceAction(serviceId: string, tenantId: string): Promise<ActionResult> {
  return changeRow("services.restore", "services", catalogItemSchema, { id: serviceId, tenantId }, restored, {
    done: () => "Service restored successfully.",
    failed: "Failed to restore service.",
  });
}

export async function deleteServiceAction(serviceId: string, tenantId: string): Promise<ActionResult> {
  return guarded("services.delete", catalogItemSchema, { id: serviceId, tenantId }, async (input, db, slug) => {
    const { count: apptCount, error: apptError } = await db
      .from("appointment_services")
      .select("*", { count: "exact", head: true })
      .eq("service_id", input.id);
    if (apptError) return { success: false, error: "Failed to check appointment references." };
    if (apptCount) {
      return {
        success: false,
        error:
          "This service is linked to existing appointments and cannot be permanently deleted. You can archive it instead to remove it from your booking menu without affecting past appointments.",
        isLinkedToAppointments: true,
      };
    }

    const { count: pkgCount, error: pkgError } = await db
      .from("package_items")
      .select("*", { count: "exact", head: true })
      .eq("service_id", input.id);
    if (pkgError) return { success: false, error: "Failed to check package references." };
    if (pkgCount) {
      return {
        success: false,
        error: "This service is bundled in one or more active packages. Please remove it from those packages or archive the service instead.",
      };
    }

    // staff skills and add-on links cascade with the service
    const { data: deleted, error } = await db
      .from("services")
      .delete()
      .eq("id", input.id)
      .eq("tenant_id", input.tenantId)
      .select("image_url")
      .maybeSingle();
    if (error || !deleted) return { success: false, error: dbErrorMessage("services.delete", error, "Failed to delete service.") };

    if (deleted.image_url) await removePhoto(db, input.tenantId, deleted.image_url);
    await revalidateServicePaths(slug);
    return { success: true, message: "Service permanently deleted." };
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Packages CRUD Actions
// ─────────────────────────────────────────────────────────────────────────────

/** the database refuses another business's services, this gives the clearer message first */
async function ownsServices(db: Db, tenantId: string, serviceIds: string[]): Promise<boolean> {
  if (serviceIds.length === 0) return true;
  const { data, error } = await db.from("services").select("id").eq("tenant_id", tenantId).in("id", serviceIds);
  return !error && data?.length === serviceIds.length;
}

/** adds the chosen services before dropping the others, so a failure never leaves the package empty */
async function saveBundle(db: Db, tenantId: string, packageId: string, serviceIds: string[]) {
  const { error } = await db.from("package_items").upsert(
    serviceIds.map((serviceId) => ({ tenant_id: tenantId, package_id: packageId, service_id: serviceId, quantity: 1 })),
    { onConflict: "package_id,service_id" },
  );
  if (error) return error;
  const removal = await db
    .from("package_items")
    .delete()
    .eq("package_id", packageId)
    .eq("tenant_id", tenantId)
    .not("service_id", "in", `(${serviceIds.join(",")})`);
  return removal.error;
}

export async function createPackageAction(raw: CreatePackageInput): Promise<ActionResult<{ id: string }>> {
  return guarded("packages.create", createPackageSchema, raw, async (input, db, slug): Promise<ActionResult<{ id: string }>> => {
    if (!(await ownsServices(db, input.tenantId, input.serviceIds))) return { success: false, error: "Invalid bundled service selection." };
    const { data: pkg, error } = await db
      .from("packages")
      .insert({
        tenant_id: input.tenantId,
        name: input.name,
        slug: slugify(input.name),
        description: input.description || null,
        price_cents: input.priceCents,
        duration_minutes: input.durationMinutes,
        active: input.active ?? true,
        is_archived: false,
      })
      .select("id")
      .single();
    if (error || !pkg) return { success: false, error: dbErrorMessage("packages.create", error, "Failed to create package.") };

    const bundleError = await saveBundle(db, input.tenantId, pkg.id, input.serviceIds);
    if (bundleError) {
      await db.from("packages").delete().eq("id", pkg.id).eq("tenant_id", input.tenantId);
      return { success: false, error: dbErrorMessage("packages.create.items", bundleError, "Failed to create package.") };
    }
    await revalidateServicePaths(slug);
    return { success: true, message: "Package created successfully.", data: { id: pkg.id } };
  });
}

export async function updatePackageAction(raw: UpdatePackageInput): Promise<ActionResult> {
  return guarded("packages.update", updatePackageSchema, raw, async (input, db, slug) => {
    if (!(await ownsServices(db, input.tenantId, input.serviceIds))) return { success: false, error: "Invalid bundled service selection." };
    const { data, error } = await db
      .from("packages")
      .update({
        name: input.name,
        description: input.description || null,
        price_cents: input.priceCents,
        duration_minutes: input.durationMinutes,
        ...(input.active === undefined ? {} : { active: input.active }),
        updated_at: new Date().toISOString(),
      })
      .eq("id", input.id)
      .eq("tenant_id", input.tenantId)
      .select("id")
      .maybeSingle();
    if (error || !data) return { success: false, error: dbErrorMessage("packages.update", error, "Failed to update package.") };

    const bundleError = await saveBundle(db, input.tenantId, input.id, input.serviceIds);
    if (bundleError) {
      return { success: false, error: dbErrorMessage("packages.update.items", bundleError, "The package was saved but its services were not. Try again.") };
    }
    await revalidateServicePaths(slug);
    return { success: true, message: "Package updated successfully." };
  });
}

export async function togglePackageStatusAction(packageId: string, tenantId: string, active: boolean): Promise<ActionResult> {
  return changeRow("packages.toggle", "packages", catalogStatusSchema, { id: packageId, tenantId, active }, toggled, {
    done: (input) => (input.active ? "Package activated." : "Package deactivated."),
    failed: "Failed to update package status.",
  });
}

export async function archivePackageAction(packageId: string, tenantId: string): Promise<ActionResult> {
  return changeRow("packages.archive", "packages", catalogItemSchema, { id: packageId, tenantId }, archived, {
    done: () => "Package archived successfully.",
    failed: "Failed to archive package.",
  });
}

export async function unarchivePackageAction(packageId: string, tenantId: string): Promise<ActionResult> {
  return changeRow("packages.restore", "packages", catalogItemSchema, { id: packageId, tenantId }, restored, {
    done: () => "Package restored successfully.",
    failed: "Failed to restore package.",
  });
}

export async function deletePackageAction(packageId: string, tenantId: string): Promise<ActionResult> {
  // package items cascade with the package
  return deleteRow("packages.delete", "packages", { id: packageId, tenantId }, { done: "Package permanently deleted.", failed: "Failed to delete package." });
}

// ─────────────────────────────────────────────────────────────────────────────
// Add-ons CRUD Actions
// ─────────────────────────────────────────────────────────────────────────────

async function saveLinks(db: Db, tenantId: string, addonId: string, serviceIds: string[]) {
  if (serviceIds.length > 0) {
    const { error } = await db.from("service_addon_links").upsert(
      serviceIds.map((serviceId) => ({ tenant_id: tenantId, addon_id: addonId, service_id: serviceId })),
      { onConflict: "service_id,addon_id" },
    );
    if (error) return error;
  }
  const stale = db.from("service_addon_links").delete().eq("addon_id", addonId).eq("tenant_id", tenantId);
  const removal = await (serviceIds.length > 0 ? stale.not("service_id", "in", `(${serviceIds.join(",")})`) : stale);
  return removal.error;
}

export async function createAddonAction(raw: CreateAddonInput): Promise<ActionResult<{ id: string }>> {
  return guarded("addons.create", createAddonSchema, raw, async (input, db, slug): Promise<ActionResult<{ id: string }>> => {
    const serviceIds = input.applicableServiceIds ?? [];
    if (!(await ownsServices(db, input.tenantId, serviceIds))) return { success: false, error: "Invalid service selection." };
    const { data: addon, error } = await db
      .from("service_addons")
      .insert({
        tenant_id: input.tenantId,
        name: input.name,
        description: input.description || null,
        price_cents: input.priceCents,
        duration_minutes: input.durationMinutes,
        active: input.active ?? true,
        is_archived: false,
      })
      .select("id")
      .single();
    if (error || !addon) return { success: false, error: dbErrorMessage("addons.create", error, "Failed to create add-on.") };

    const linkError = await saveLinks(db, input.tenantId, addon.id, serviceIds);
    if (linkError) {
      await db.from("service_addons").delete().eq("id", addon.id).eq("tenant_id", input.tenantId);
      return { success: false, error: dbErrorMessage("addons.create.links", linkError, "Failed to create add-on.") };
    }
    await revalidateServicePaths(slug);
    return { success: true, message: "Add-on created successfully.", data: { id: addon.id } };
  });
}

export async function updateAddonAction(raw: UpdateAddonInput): Promise<ActionResult> {
  return guarded("addons.update", updateAddonSchema, raw, async (input, db, slug) => {
    const serviceIds = input.applicableServiceIds ?? [];
    if (!(await ownsServices(db, input.tenantId, serviceIds))) return { success: false, error: "Invalid service selection." };
    const { data, error } = await db
      .from("service_addons")
      .update({
        name: input.name,
        description: input.description || null,
        price_cents: input.priceCents,
        duration_minutes: input.durationMinutes,
        ...(input.active === undefined ? {} : { active: input.active }),
        updated_at: new Date().toISOString(),
      })
      .eq("id", input.id)
      .eq("tenant_id", input.tenantId)
      .select("id")
      .maybeSingle();
    if (error || !data) return { success: false, error: dbErrorMessage("addons.update", error, "Failed to update add-on.") };

    const linkError = await saveLinks(db, input.tenantId, input.id, serviceIds);
    if (linkError) {
      return { success: false, error: dbErrorMessage("addons.update.links", linkError, "The add-on was saved but its services were not. Try again.") };
    }
    await revalidateServicePaths(slug);
    return { success: true, message: "Add-on updated successfully." };
  });
}

export async function toggleAddonStatusAction(addonId: string, tenantId: string, active: boolean): Promise<ActionResult> {
  return changeRow("addons.toggle", "service_addons", catalogStatusSchema, { id: addonId, tenantId, active }, toggled, {
    done: (input) => (input.active ? "Add-on activated." : "Add-on deactivated."),
    failed: "Failed to update add-on status.",
  });
}

export async function archiveAddonAction(addonId: string, tenantId: string): Promise<ActionResult> {
  return changeRow("addons.archive", "service_addons", catalogItemSchema, { id: addonId, tenantId }, archived, {
    done: () => "Add-on archived successfully.",
    failed: "Failed to archive add-on.",
  });
}

export async function unarchiveAddonAction(addonId: string, tenantId: string): Promise<ActionResult> {
  return changeRow("addons.restore", "service_addons", catalogItemSchema, { id: addonId, tenantId }, restored, {
    done: () => "Add-on restored successfully.",
    failed: "Failed to restore add-on.",
  });
}

export async function deleteAddonAction(addonId: string, tenantId: string): Promise<ActionResult> {
  // service links cascade with the add-on
  return deleteRow("addons.delete", "service_addons", { id: addonId, tenantId }, { done: "Add-on permanently deleted.", failed: "Failed to delete add-on." });
}
