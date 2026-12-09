// database and rls checks for the storefront inquiries inbox.
// local stack only: supabase db reset && npm run test:db
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";

if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("test:db writes test data, so it only runs against a local Supabase stack.");
}

const options = { auth: { autoRefreshToken: false, persistSession: false } };
const service = createClient(url, secret, options);
const anon = createClient(url, publishable, options);
const created = { users: [], applications: [], tenants: [] };

async function must(query) {
  const { data, error } = await query;
  assert.equal(error, null, error?.message);
  return data;
}

async function createAccount(prefix) {
  const email = `${prefix}-${randomUUID().slice(0, 8)}@example.test`;
  const password = `Aa1!${randomUUID()}`;
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
  assert.equal(error, null);
  created.users.push(data.user.id);
  return { id: data.user.id, email, password };
}

const ACTOR = (await createAccount("inq-actor")).id;

async function createBusiness() {
  const owner = await createAccount("inq-owner");
  const mark = randomUUID().slice(0, 8);
  const now = new Date().toISOString();
  const app = await must(
    service
      .from("account_applications")
      .insert({
        reference_code: `FID-INQ-${mark}`,
        user_id: owner.id,
        full_name: "Inbox Owner",
        email: owner.email,
        plan_code: "business",
        terms_accepted_at: now,
        consent_accepted_at: now,
      })
      .select("id")
      .single()
  );
  created.applications.push(app.id);
  await must(
    service.from("application_businesses").insert({
      application_id: app.id,
      business_name: `Inbox Studio ${mark}`,
      business_type: "Salon",
      established_year: 2021,
      street_address: "1 Test Street",
      city: "Cebu City",
      province: "Cebu",
      zip_code: "6000",
    })
  );
  const tenantId = await must(
    service.rpc("approve_application", {
      p_application_id: app.id,
      p_actor_id: ACTOR,
      p_actor_name: "Inbox Admin",
      p_slug_base: `inbox-${mark}`,
      p_trial_days: 30,
    })
  );
  created.tenants.push(tenantId);
  const client = createClient(url, publishable, options);
  assert.equal((await client.auth.signInWithPassword({ email: owner.email, password: owner.password })).error, null);
  return { tenantId, client };
}

async function createMember(tenantId, role) {
  const account = await createAccount(`inq-${role}`);
  await must(
    service.from("profiles").upsert({ id: account.id, email: account.email, full_name: `Inbox ${role}`, tenant_id: tenantId, role }, { onConflict: "id" })
  );
  await must(service.from("tenant_memberships").insert({ tenant_id: tenantId, profile_id: account.id, role }));
  const client = createClient(url, publishable, options);
  assert.equal((await client.auth.signInWithPassword({ email: account.email, password: account.password })).error, null);
  return { id: account.id, client };
}

after(async () => {
  for (const id of created.tenants) {
    await service.from("inquiries").delete().eq("tenant_id", id);
  }
  if (created.applications.length) await service.from("admin_activity_log").delete().in("application_id", created.applications);
  if (created.applications.length) await service.from("account_applications").delete().in("id", created.applications);
  if (created.tenants.length) await service.from("tenants").delete().in("id", created.tenants);
  for (const id of created.users) await service.auth.admin.deleteUser(id);
});

test("operational team can read and update inquiry status/notes while staff, anon, and other tenants are blocked", async () => {
  const mine = await createBusiness();
  const other = await createBusiness();
  const [admin, receptionist, staff] = await Promise.all([
    createMember(mine.tenantId, "admin"),
    createMember(mine.tenantId, "receptionist"),
    createMember(mine.tenantId, "staff"),
  ]);

  const inquiry = await must(
    service
      .from("inquiries")
      .insert({
        tenant_id: mine.tenantId,
        name: "Isabel Navarro",
        email: "isabel@example.test",
        phone: "+639171234567",
        topic: "Bridal inquiry",
        message: "Do you offer bridal packages?",
      })
      .select("id, status, internal_note")
      .single()
  );
  assert.equal(inquiry.status, "unread");
  assert.equal(inquiry.internal_note, "");

  // anon cannot read inquiries
  assert.ok((await anon.from("inquiries").select("*").eq("id", inquiry.id)).error);

  // same-tenant service staff and another business's owner see nothing
  assert.deepEqual(await must(staff.client.from("inquiries").select("id").eq("tenant_id", mine.tenantId)), []);
  assert.deepEqual(await must(other.client.from("inquiries").select("id").eq("tenant_id", mine.tenantId)), []);

  // receptionist can mark read
  const readRow = await must(
    receptionist.client
      .from("inquiries")
      .update({ status: "read", read_at: new Date().toISOString() })
      .eq("tenant_id", mine.tenantId)
      .eq("id", inquiry.id)
      .select("status")
      .single()
  );
  assert.equal(readRow.status, "read");

  // admin can resolve and save an internal note
  const resolvedRow = await must(
    admin.client
      .from("inquiries")
      .update({ status: "resolved", resolved_at: new Date().toISOString(), internal_note: "Sent bridal brochure." })
      .eq("tenant_id", mine.tenantId)
      .eq("id", inquiry.id)
      .select("status, internal_note")
      .single()
  );
  assert.equal(resolvedRow.status, "resolved");
  assert.equal(resolvedRow.internal_note, "Sent bridal brochure.");

  // column-level privileges prevent mutating submitted customer content or deleting records
  assert.ok((await mine.client.from("inquiries").update({ message: "tampered" }).eq("id", inquiry.id)).error);
  assert.ok((await mine.client.from("inquiries").delete().eq("id", inquiry.id)).error);

  // check constraints enforce valid status and note length <= 2000
  assert.ok((await mine.client.from("inquiries").update({ status: "invalid" }).eq("id", inquiry.id)).error);
  assert.ok((await mine.client.from("inquiries").update({ internal_note: "x".repeat(2001) }).eq("id", inquiry.id)).error);

  // suspended business blocks further updates
  await must(service.from("tenants").update({ status: "suspended" }).eq("id", mine.tenantId));
  const suspendedUpdate = await mine.client
    .from("inquiries")
    .update({ internal_note: "Should fail while suspended" })
    .eq("tenant_id", mine.tenantId)
    .eq("id", inquiry.id)
    .select("id");
  assert.ok(suspendedUpdate.error || suspendedUpdate.data?.length === 0);
});
