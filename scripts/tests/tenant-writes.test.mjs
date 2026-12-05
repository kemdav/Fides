// database checks for suspended businesses and appointment balances.
// local stack only: supabase db reset && npm run test:db
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";

if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("test:db writes test data, so it only runs against a local Supabase stack.");
}

const options = { auth: { autoRefreshToken: false, persistSession: false } };
const service = createClient(url, secret, options);
const owner = createClient(url, publishable, options);

// a business of its own, so suspending it cannot disturb the other tests
const mark = randomUUID().slice(0, 8);
const email = `writes-${mark}@example.test`;
const password = randomUUID();
let tenantId;
let userId;
let appointmentId;

async function must(query) {
  const { data, error } = await query;
  assert.equal(error, null, error?.message);
  return data;
}

const setStatus = (status) => must(service.from("tenants").update({ status }).eq("id", tenantId));
const balance = () => must(service.from("appointments").select("paid_cents, payment_status").eq("id", appointmentId).single());

before(async () => {
  const user = await service.auth.admin.createUser({ email, password, email_confirm: true });
  assert.equal(user.error, null);
  userId = user.data.user.id;
  tenantId = (await must(service.from("tenants").insert({ name: "Writes Test", slug: `writes-test-${mark}`, status: "active" }).select("id").single())).id;
  await must(service.from("profiles").upsert({ id: userId, email, full_name: "Writes Owner", role: "owner", tenant_id: tenantId }));
  await must(service.from("tenant_memberships").insert({ tenant_id: tenantId, profile_id: userId, role: "owner" }));
  const staffId = (await must(service.from("staff_members").insert({ tenant_id: tenantId, full_name: "Writes Staff" }).select("id").single())).id;
  const starts = new Date(Date.now() + 86400000);
  appointmentId = (
    await must(
      service
        .from("appointments")
        .insert({ tenant_id: tenantId, staff_id: staffId, starts_at: starts.toISOString(), ends_at: new Date(starts.getTime() + 3600000).toISOString(), total_cents: 1000 })
        .select("id")
        .single()
    )
  ).id;
  assert.equal((await owner.auth.signInWithPassword({ email, password })).error, null);
});

after(async () => {
  await service.from("tenants").update({ status: "active" }).eq("id", tenantId);
  await service.from("payments").delete().eq("tenant_id", tenantId);
  await service.from("tenants").delete().eq("id", tenantId);
  await service.auth.admin.deleteUser(userId);
});

test("balances follow the payment records and cannot be set by hand", async () => {
  const pay = (amount) => must(service.from("payments").insert({ tenant_id: tenantId, appointment_id: appointmentId, amount_cents: amount, status: "paid" }).select("id").single());
  const first = await pay(400);
  assert.deepEqual(await balance(), { paid_cents: 400, payment_status: "partial" });
  await pay(600);
  assert.deepEqual(await balance(), { paid_cents: 1000, payment_status: "paid" });
  await must(service.from("payments").update({ status: "voided" }).eq("id", first.id));
  assert.deepEqual(await balance(), { paid_cents: 600, payment_status: "partial" });

  for (const change of [{ paid_cents: 1000 }, { payment_status: "paid" }]) {
    assert.equal((await owner.from("appointments").update(change).eq("id", appointmentId)).error?.code, "42501");
  }
  // lowering the price to what was paid settles it
  await must(owner.from("appointments").update({ total_cents: 600 }).eq("id", appointmentId));
  assert.deepEqual(await balance(), { paid_cents: 600, payment_status: "paid" });
});

test("category moves save the active order and reject unavailable targets", async (context) => {
  const categoryIds = Array.from({ length: 4 }, () => randomUUID());
  const [first, second, third, archived] = categoryIds;
  context.after(async () => {
    await must(service.from("service_categories").delete().eq("tenant_id", tenantId).in("id", categoryIds));
  });
  await must(service.from("service_categories").insert(
    categoryIds.map((id, index) => ({
      id, tenant_id: tenantId, name: `Category ${index + 1}`, slug: id,
      active: id !== archived, sort_order: (index + 1) * 10,
    })),
  ));
  const activeOrder = async () => (await must(owner.from("service_categories")
    .select("id").eq("tenant_id", tenantId).eq("active", true)
    .order("sort_order").order("id"))).map(({ id }) => id);
  const args = { p_tenant_id: tenantId, p_id: third, p_target_id: first, p_before: true };
  const anonymous = createClient(url, publishable, options);

  assert.equal((await anonymous.rpc("move_service_category", args)).error?.code, "42501");
  assert.equal((await owner.rpc("move_service_category", { ...args, p_target_id: archived })).error?.code, "P0002");
  assert.equal((await owner.rpc("move_service_category", { ...args, p_tenant_id: randomUUID() })).error?.code, "P0002");
  assert.deepEqual(await activeOrder(), [first, second, third]);

  await must(owner.rpc("move_service_category", args));
  assert.deepEqual(await activeOrder(), [third, first, second]);
  await must(owner.rpc("move_service_category", { ...args, p_target_id: second, p_before: false }));
  assert.deepEqual(await activeOrder(), [first, second, third]);
  assert.deepEqual(await must(service.from("service_categories").select("active, sort_order").eq("id", archived).single()),
    { active: false, sort_order: 40 });

  const order = { p_tenant_id: tenantId, p_category_ids: [third, second, first] };
  assert.equal((await anonymous.rpc("reorder_service_categories", order)).error?.code, "42501");
  assert.equal((await owner.rpc("reorder_service_categories", { ...order, p_category_ids: [third, second, archived] })).error?.code, "40001");
  assert.equal((await owner.rpc("reorder_service_categories", { ...order, p_category_ids: [third, third, first] })).error?.code, "22023");
  assert.deepEqual(await activeOrder(), [first, second, third]);
  await must(owner.rpc("reorder_service_categories", order));
  assert.deepEqual(await activeOrder(), [third, second, first]);

  const changes = {
    p_tenant_id: tenantId,
    p_category_ids: [first, second, third],
    p_renames: [{ id: first, name: "New first name" }],
  };
  const firstName = async () => (await must(owner.from("service_categories").select("name").eq("id", first).single())).name;
  assert.equal((await anonymous.rpc("save_service_category_changes", changes)).error?.code, "42501");
  assert.equal((await owner.rpc("save_service_category_changes", {
    ...changes,
    p_renames: [...changes.p_renames, { id: randomUUID(), name: "Missing category" }],
  })).error?.code, "P0002");
  assert.deepEqual(await activeOrder(), [third, second, first]);
  assert.equal(await firstName(), "Category 1");

  await must(owner.rpc("save_service_category_changes", changes));
  assert.deepEqual(await activeOrder(), [first, second, third]);
  assert.equal(await firstName(), "New first name");
  await must(owner.rpc("save_service_category_changes", {
    p_tenant_id: tenantId, p_renames: [{ id: first, name: "Rename only" }],
  }));
  assert.equal(await firstName(), "Rename only");
});

test("category deletion keeps linked services and clears their category", async (context) => {
  const categoryId = randomUUID();
  const serviceId = randomUUID();
  context.after(async () => {
    await must(service.from("services").delete().eq("tenant_id", tenantId).eq("id", serviceId));
    await must(service.from("service_categories").delete().eq("tenant_id", tenantId).eq("id", categoryId));
  });

  await must(service.from("service_categories").insert({ id: categoryId, tenant_id: tenantId, name: "Delete test", slug: categoryId }));
  await must(service.from("services").insert({
    id: serviceId, tenant_id: tenantId, name: "Linked service", slug: serviceId,
    category_id: categoryId, duration_minutes: 30, price_cents: 1000,
  }));
  const args = { p_tenant_id: tenantId, p_id: categoryId };
  const anonymous = createClient(url, publishable, options);
  assert.equal((await anonymous.rpc("delete_service_category", args)).error?.code, "42501");
  assert.equal((await owner.rpc("delete_service_category", { ...args, p_tenant_id: randomUUID() })).error?.code, "P0002");
  const draft = { p_tenant_id: tenantId, p_deleted_ids: [categoryId], p_renames: [] };
  assert.equal((await anonymous.rpc("save_service_category_draft", draft)).error?.code, "42501");
  assert.equal((await owner.rpc("save_service_category_draft", {
    ...draft, p_renames: [{ id: randomUUID(), name: "Missing category" }],
  })).error?.code, "P0002");
  assert.deepEqual(await must(owner.from("service_categories").select("id").eq("id", categoryId).single()), { id: categoryId });
  assert.deepEqual(await must(owner.from("services").select("id, category_id").eq("id", serviceId).single()),
    { id: serviceId, category_id: categoryId });
  await must(owner.rpc("save_service_category_draft", draft));
  assert.equal(await must(owner.from("service_categories").select("id").eq("id", categoryId).maybeSingle()), null);
  assert.deepEqual(await must(owner.from("services").select("id, category_id").eq("id", serviceId).single()),
    { id: serviceId, category_id: null });
});

test("a suspended business cannot write, and can again once reactivated", async () => {
  const addService = () => owner.from("services").insert({ tenant_id: tenantId, name: "Cut", slug: `cut-${randomUUID().slice(0, 8)}`, duration_minutes: 30, price_cents: 100 });
  const edits = () => [
    addService(),
    owner.from("appointments").update({ notes: "x" }).eq("id", appointmentId),
    owner.from("tenants").update({ name: "Renamed" }).eq("id", tenantId),
    owner.storage.from("tenant-assets").upload(`${tenantId}/${randomUUID()}.png`, new Blob(["x"], { type: "image/png" })),
  ];

  await must(addService());
  await setStatus("suspended");
  for (const [index, result] of (await Promise.all(edits())).entries()) assert.ok(result.error, `write ${index} allowed while suspended`);
  // billing stays open
  const billing = await owner.from("tenant_billing_profiles").insert({ tenant_id: tenantId, billing_name: "Writes Test", billing_email: email });
  assert.equal(billing.error, null);
  // reading is still allowed
  assert.ok((await must(owner.from("services").select("id").eq("tenant_id", tenantId))).length);

  await setStatus("active");
  await must(addService());
});

test("every business table is either protected or deliberately exempt", async () => {
  const spec = await (await fetch(`${url}/rest/v1/`, { headers: { apikey: secret, Authorization: `Bearer ${secret}` } })).json();
  const exempt = ["profiles", "account_applications", "subscriptions", "subscription_invoices", "subscription_payment_submissions", "tenant_billing_profiles"];
  const tables = Object.entries(spec.definitions)
    .filter(([name, definition]) => definition.properties.tenant_id && !exempt.includes(name))
    .map(([name]) => name);
  assert.ok(tables.length > 20);
  // read-only list views join several tables, so nothing can be written through them
  const views = ["customer_registry", "appointment_list", "report_ledger", "admin_invoice_list", "admin_payment_queue"];

  await setStatus("suspended");
  try {
    // the trigger runs before constraints, so even an incomplete row is turned away for the right reason.
    // tables clients cannot write at all are refused earlier, also with 42501
    for (const table of tables) {
      const { error } = await owner.from(table).insert({ tenant_id: tenantId });
      if (views.includes(table)) {
        assert.ok(error, `${table} accepted a write`);
        continue;
      }
      assert.equal(error?.code, "42501", `${table}: ${error?.code} ${error?.message}`);
    }
  } finally {
    await setStatus("active");
  }
});

test("category and photo changes stay within the merchant catalog", async () => {
  const anonymous = createClient(url, publishable, options);
  const category = (operation, fields = {}) => owner.rpc("manage_service_category", {
    p_tenant_id: tenantId, p_operation: operation, ...fields,
  });

  const otherTenant = randomUUID();
  assert.ok((await anonymous.rpc("manage_service_category", {
    p_tenant_id: tenantId, p_operation: "create", p_name: "Anonymous category",
  })).error);
  assert.ok((await category("create", { p_tenant_id: otherTenant, p_name: "Foreign category" })).error);

  await must(category("create", { p_name: "Hair" }));
  await must(category("create", { p_name: "Nails" }));
  const categories = () => must(owner.from("service_categories").select("id, name, active")
    .eq("tenant_id", tenantId).order("sort_order").order("id"));
  const [hair, nails] = await categories();
  assert.equal(hair.name, "Hair");
  assert.equal(nails.name, "Nails");
  await must(category("rename", { p_id: nails.id, p_name: "Nail care" }));
  await must(category("up", { p_id: nails.id }));
  assert.deepEqual((await categories()).map(({ name }) => name), ["Nail care", "Hair"]);

  const photo = new Blob([Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK7sAAAAASUVORK5CYII=",
    "base64",
  )], { type: "image/png" });
  const bucket = owner.storage.from("service-photos");
  const path = `${tenantId}/${randomUUID()}.png`;
  assert.ok((await bucket.upload(`${otherTenant}/${randomUUID()}.png`, photo)).error);
  await setStatus("suspended");
  try {
    assert.ok((await bucket.upload(path, photo)).error);
  } finally {
    await setStatus("active");
  }
  await must(bucket.upload(path, photo));
  const imageUrl = bucket.getPublicUrl(path).data.publicUrl;
  const fields = {
    p_tenant_id: tenantId, p_id: null, p_name: "Photo service", p_description: null,
    p_duration_minutes: 30, p_buffer_minutes: 0, p_price_cents: 100, p_category_id: hair.id,
    p_active: true, p_staff_ids: [], p_image_url: imageUrl, p_replace_image: true,
  };
  let savedId;
  try {
    assert.ok((await anonymous.rpc("save_catalog_service", fields)).error);
    const saved = await must(owner.rpc("save_catalog_service", fields).single());
    savedId = saved.id;
    assert.equal(saved.image_url, imageUrl);
    const download = await fetch(imageUrl);
    assert.ok(download.ok);
    await download.arrayBuffer();

    await must(category("archive", { p_id: hair.id }));
    assert.equal((await categories()).find(({ id }) => id === hair.id).active, false);
    assert.equal((await owner.rpc("save_catalog_service", fields)).error?.code, "22023");
    const updated = await must(owner.rpc("save_catalog_service", {
      ...fields, p_id: savedId, p_image_url: null,
    }).single());
    assert.equal(updated.image_url, null);
    assert.equal(updated.previous_image_url, imageUrl);
    const serviceRow = await must(owner.from("services").select("category_id").eq("id", savedId).single());
    assert.equal(serviceRow.category_id, hair.id);
    await must(category("restore", { p_id: hair.id }));
    assert.equal((await categories()).find(({ id }) => id === hair.id).active, true);
  } finally {
    if (savedId) await service.from("services").delete().eq("id", savedId);
    await must(bucket.remove([path]));
    await service.from("service_categories").delete().in("id", [hair.id, nails.id]);
  }
});

test("at most three active services can be featured per business", async (context) => {
  const createdIds = [];
  context.after(async () => {
    if (createdIds.length) await service.from("services").delete().in("id", createdIds);
  });

  for (let i = 1; i <= 4; i += 1) {
    const saved = await must(owner.rpc("save_catalog_service", {
      p_tenant_id: tenantId, p_id: null, p_name: `Featured ${i}`, p_description: null,
      p_duration_minutes: 30, p_buffer_minutes: 0, p_price_cents: 500, p_category_id: null,
      p_active: true, p_staff_ids: [], p_replace_image: true, p_image_url: null,
      p_featured: i <= 3,
    }).single());
    createdIds.push(saved.id);
  }

  // fourth featured service is rejected
  const fourthError = (await owner.rpc("save_catalog_service", {
    p_tenant_id: tenantId, p_id: createdIds[3], p_name: "Featured 4", p_description: null,
    p_duration_minutes: 30, p_buffer_minutes: 0, p_price_cents: 500, p_category_id: null,
    p_active: true, p_staff_ids: [], p_replace_image: false, p_image_url: null,
    p_featured: true,
  }).single()).error;
  assert.equal(fourthError?.code, "22023");

  // deactivating one featured service frees its slot for another
  await must(owner.from("services").update({ active: false }).eq("id", createdIds[0]));
  assert.equal((await must(owner.from("services").select("featured").eq("id", createdIds[0]).single())).featured, false);

  await must(owner.rpc("save_catalog_service", {
    p_tenant_id: tenantId, p_id: createdIds[3], p_name: "Featured 4", p_description: null,
    p_duration_minutes: 30, p_buffer_minutes: 0, p_price_cents: 500, p_category_id: null,
    p_active: true, p_staff_ids: [], p_replace_image: false, p_image_url: null,
    p_featured: true,
  }).single());
  assert.equal((await must(owner.from("services").select("featured").eq("id", createdIds[3]).single())).featured, true);
});
