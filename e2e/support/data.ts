// test data for the smoke suite. writes go through the service key, so this refuses anything but a local stack.
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database.types";

// seeded by supabase/seed.sql
export const SEED = {
  slug: "bella-vita",
  tenantId: "11111111-1111-4111-8111-111111111111",
  haircutServiceId: "22222222-2222-4222-8222-222222222201",
  owner: "owner@bellavita.com",
  admin: "admin@fides.app",
  password: "Password123!",
} as const;

type Service = SupabaseClient<Database>;
let client: Service | undefined;

function service(): Service {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key) throw new Error("e2e needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (see .env.local)");
  if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
    throw new Error("e2e writes test data, so it only runs against a local Supabase stack.");
  }
  client = createClient<Database>(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  return client;
}

function must<T>(result: { data: T; error: { message: string } | null }, what: string): NonNullable<T> {
  const { data, error } = result;
  if (error || data === null || data === undefined) throw new Error(`${what}: ${error?.message ?? "no data"}`);
  return data;
}

export type ConfirmedAppointment = { appointmentId: string; customerId: string };

// a confirmed appointment starting soon at the seeded business, ready to check in
export async function createConfirmedAppointment(): Promise<ConfirmedAppointment> {
  const db = service();
  const staff = must(
    await db.from("staff_members").select("id").eq("tenant_id", SEED.tenantId).eq("active", true).limit(1).single(),
    "find staff"
  );
  const customer = must(
    await db
      .from("customers")
      .insert({ tenant_id: SEED.tenantId, full_name: "E2E Check In", email: `e2e-checkin-${randomUUID().slice(0, 8)}@example.test` })
      .select("id")
      .single(),
    "create customer"
  );
  const starts = new Date(Date.now() + 30 * 60_000);
  const appointment = must(
    await db
      .from("appointments")
      .insert({
        tenant_id: SEED.tenantId,
        customer_id: customer.id,
        staff_id: staff.id,
        source: "online",
        status: "confirmed",
        starts_at: starts.toISOString(),
        ends_at: new Date(starts.getTime() + 30 * 60_000).toISOString(),
        // bookings made in the app always carry one, and notification emails need it
        timezone: "Asia/Manila",
      })
      .select("id")
      .single(),
    "create appointment"
  );
  return { appointmentId: appointment.id, customerId: customer.id };
}

export async function appointmentStatus(appointmentId: string): Promise<string | null> {
  const row = must(await service().from("appointments").select("status").eq("id", appointmentId).single(), "read appointment");
  return row.status;
}

export async function removeCustomer(customerId: string): Promise<void> {
  const db = service();
  await db.from("appointments").delete().eq("customer_id", customerId);
  await db.from("customers").delete().eq("id", customerId);
}

// guest bookings create the customer by email, so tests clean up the same way
export async function removeCustomersByEmail(email: string): Promise<number> {
  const db = service();
  const rows = must(await db.from("customers").select("id").eq("email", email), "find customers");
  for (const row of rows) await removeCustomer(row.id);
  return rows.length;
}

export async function bookingStatusFor(email: string): Promise<string | null> {
  const db = service();
  const customer = must(await db.from("customers").select("id").eq("email", email).eq("tenant_id", SEED.tenantId), "find customer");
  const first = customer[0];
  if (!first) return null;
  const appointments = must(await db.from("appointments").select("status").eq("customer_id", first.id), "find appointments");
  return appointments[0]?.status ?? null;
}

export type NewBusiness = { tenantId: string; slug: string; email: string; password: string; cleanup: () => Promise<void> };

// an approved but unpublished business, the state an owner is in right after approval
export async function createApprovedBusiness(): Promise<NewBusiness> {
  const db = service();
  const mark = randomUUID().slice(0, 8);
  const email = `e2e-owner-${mark}@example.test`;
  const password = `Aa1!${randomUUID()}`;
  const user = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (user.error) throw new Error(`create owner: ${user.error.message}`);
  const userId = user.data.user.id;
  const actor = must(await db.from("profiles").select("id").eq("email", SEED.admin).single(), "find admin");
  const now = new Date().toISOString();
  const application = must(
    await db
      .from("account_applications")
      .insert({
        reference_code: `FID-E2E-${mark}`,
        user_id: userId,
        full_name: "E2E Owner",
        email,
        plan_code: "business",
        terms_accepted_at: now,
        consent_accepted_at: now,
      })
      .select("id")
      .single(),
    "create application"
  );
  must(
    await db
      .from("application_businesses")
      .insert({
        application_id: application.id,
        business_name: `E2E Studio ${mark}`,
        business_type: "Salon",
        established_year: 2020,
        street_address: "1 Test Street",
        city: "Cebu City",
        province: "Cebu",
        zip_code: "6000",
      })
      .select("application_id")
      .single(),
    "create business"
  );
  const tenantId = must(
    await db.rpc("approve_application", {
      p_application_id: application.id,
      p_actor_id: actor.id,
      p_actor_name: "E2E Admin",
      p_slug_base: `e2e-studio-${mark}`,
      p_trial_days: 30,
    }),
    "approve application"
  );
  const tenant = must(await db.from("tenants").select("slug").eq("id", tenantId).single(), "read tenant");

  return {
    tenantId,
    slug: tenant.slug,
    email,
    password,
    cleanup: async () => {
      // logo and cover uploads from the website setup
      for (const folder of ["logo", "cover"]) {
        const files = await db.storage.from("tenant-assets").list(`${tenantId}/${folder}`);
        const paths = (files.data ?? []).map((file) => `${tenantId}/${folder}/${file.name}`);
        if (paths.length) await db.storage.from("tenant-assets").remove(paths);
      }
      await db.from("admin_activity_log").delete().eq("application_id", application.id);
      await db.from("account_applications").delete().eq("id", application.id);
      await db.from("tenants").delete().eq("id", tenantId);
      await db.auth.admin.deleteUser(userId);
    },
  };
}

export async function websiteState(tenantId: string): Promise<{ slug: string; published: boolean }> {
  const db = service();
  const tenant = must(await db.from("tenants").select("slug").eq("id", tenantId).single(), "read tenant");
  const settings = must(await db.from("tenant_settings").select("is_published").eq("tenant_id", tenantId).single(), "read settings");
  return { slug: tenant.slug, published: settings.is_published };
}

export type CustomerAccount = { email: string; password: string; name: string; profileId: string; cleanup: () => Promise<void> };

// a verified customer account at the seeded business, as registration leaves it
export async function createCustomerAccount(options?: {
  phone?: string;
  withoutMembership?: boolean;
}): Promise<CustomerAccount> {
  const db = service();
  const email = `e2e-customer-${randomUUID().slice(0, 8)}@example.test`;
  const password = `Aa1!${randomUUID()}`;
  const name = "E2E Customer";
  const user = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role: "customer", customer_signup_slug: SEED.slug },
    user_metadata: { full_name: name, ...(options?.phone ? { phone: options.phone } : {}) },
  });
  if (user.error) throw new Error(`create customer: ${user.error.message}`);
  const userId = user.data.user.id;
  if (options?.withoutMembership) {
    // mirror seeded / customer-signup accounts that link through customers.profile_id without a membership row
    await db.from("tenant_memberships").delete().eq("tenant_id", SEED.tenantId).eq("profile_id", userId);
  }
  return {
    email,
    password,
    name,
    profileId: userId,
    cleanup: async () => {
      await removeCustomersByEmail(email);
      await db.auth.admin.deleteUser(userId);
    },
  };
}

export async function customerTourProgress(profileId: string): Promise<{ tour_key: string; step: number; status: string }[]> {
  return must(await service().from("customer_tutorial_progress").select("tour_key, step, status")
    .eq("tenant_id", SEED.tenantId).eq("profile_id", profileId), "read customer tour progress");
}

export async function createWorkspaceOwner(): Promise<{ email: string; password: string; cleanup: () => Promise<void> }> {
  const db = service();
  const email = `e2e-workspace-owner-${randomUUID().slice(0, 8)}@example.test`;
  const password = `Aa1!${randomUUID()}`;
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw new Error(`create workspace owner: ${error.code ?? "unknown"}`);
  const { user } = data;
  try {
    must(await db.from("tenant_memberships").insert({ tenant_id: SEED.tenantId, profile_id: user.id, role: "owner" })
      .select("profile_id").single(), "give workspace owner access");
  } catch (error) {
    await db.auth.admin.deleteUser(user.id);
    throw error;
  }
  return { email, password, cleanup: async () => { await db.auth.admin.deleteUser(user.id); } };
}

export async function addService(tenantId: string): Promise<void> {
  must(
    await service()
      .from("services")
      .insert({ tenant_id: tenantId, name: "E2E Haircut", slug: `e2e-haircut-${randomUUID().slice(0, 8)}`, duration_minutes: 30, price_cents: 50000, active: true })
      .select("id")
      .single(),
    "create service"
  );
}

export type PlatformAdmin = { email: string; password: string; cleanup: () => Promise<void> };

// a disposable administrator, so the test never depends on the seeded admin's two-step settings
export async function createPlatformAdmin(): Promise<PlatformAdmin> {
  const db = service();
  const email = `e2e-admin-${randomUUID().slice(0, 8)}@example.test`;
  const password = `Aa1!${randomUUID()}`;
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw new Error(`create admin: ${error.code ?? "unknown"}`);
  const userId = data.user.id;
  try {
    must(await db.from("platform_admins").insert({ user_id: userId, display_name: "E2E Admin" }).select("user_id").single(), "make admin");
  } catch (failure) {
    await db.auth.admin.deleteUser(userId);
    throw failure;
  }
  return {
    email,
    password,
    cleanup: async () => {
      await db.from("admin_activity_log").delete().eq("actor_id", userId);
      await db.auth.admin.deleteUser(userId);
    },
  };
}

export type PendingApplication = { applicationId: string; business: string; cleanup: () => Promise<void> };

// a submitted application with every required document on file, ready for an administrator to approve
export async function createPendingApplication(): Promise<PendingApplication> {
  const db = service();
  const mark = randomUUID().slice(0, 8);
  const email = `e2e-applicant-${mark}@example.test`;
  const user = await db.auth.admin.createUser({ email, password: `Aa1!${randomUUID()}`, email_confirm: true });
  if (user.error) throw new Error(`create applicant: ${user.error.message}`);
  const userId = user.data.user.id;
  const business = `E2E Review ${mark}`;
  const now = new Date().toISOString();
  const application = must(
    await db
      .from("account_applications")
      .insert({
        reference_code: `FID-E2E-${mark}`,
        user_id: userId,
        full_name: "E2E Applicant",
        email,
        plan_code: "business",
        terms_accepted_at: now,
        consent_accepted_at: now,
        submitted_at: now,
      })
      .select("id")
      .single(),
    "create application"
  );
  const cleanup = async () => {
    // approval creates a business for the application
    const tenantId = (await db.from("account_applications").select("tenant_id").eq("id", application.id).maybeSingle()).data?.tenant_id;
    await db.from("admin_activity_log").delete().eq("application_id", application.id);
    await db.from("account_applications").delete().eq("id", application.id);
    if (tenantId) await db.from("tenants").delete().eq("id", tenantId);
    await db.auth.admin.deleteUser(userId);
  };
  try {
    must(
      await db
        .from("application_businesses")
        .insert({
          application_id: application.id,
          business_name: business,
          business_type: "Salon",
          established_year: 2020,
          street_address: "1 Test Street",
          city: "Cebu City",
          province: "Cebu",
          zip_code: "6000",
        })
        .select("application_id")
        .single(),
      "create business"
    );
    const required = must(await db.rpc("missing_required_documents", { _application_id: application.id }), "list required documents");
    if (required.length) {
      must(
        await db
          .from("application_documents")
          .insert(required.map(({ code }) => ({
            application_id: application.id,
            user_id: userId,
            document_type: code,
            file_name: `${code}.pdf`,
            storage_path: `${userId}/e2e/${code}.pdf`,
            mime_type: "application/pdf",
            size_bytes: 1024,
          })))
          .select("id"),
        "add documents"
      );
    }
  } catch (failure) {
    await cleanup();
    throw failure;
  }
  return { applicationId: application.id, business, cleanup };
}

export async function applicationStatus(applicationId: string): Promise<string> {
  const row = must(await service().from("account_applications").select("status").eq("id", applicationId).single(), "read application");
  return row.status;
}
