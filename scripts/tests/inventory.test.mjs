// database checks for inventory: stock only moves through the guarded functions, per branch, and completed visits use supplies.
// local stack only: npm run test:db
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

async function must(query) {
  const { data, error } = await query;
  assert.equal(error, null, error?.message);
  return data;
}

const users = [];
const tenants = [];
async function person(tenantId, role) {
  const email = `inventory-${role}-${randomUUID().slice(0, 8)}@example.test`;
  const password = `Aa1!${randomUUID()}`;
  const user = await service.auth.admin.createUser({ email, password, email_confirm: true });
  assert.equal(user.error, null);
  const userId = user.data.user.id;
  users.push(userId);
  await must(service.from("profiles").upsert({ id: userId, email, full_name: `Inventory ${role}`, role, tenant_id: tenantId }));
  await must(service.from("tenant_memberships").insert({ tenant_id: tenantId, profile_id: userId, role }));
  const client = createClient(url, publishable, options);
  assert.equal((await client.auth.signInWithPassword({ email, password })).error, null);
  return { userId, client };
}

async function business(label) {
  const mark = randomUUID().slice(0, 8);
  const id = (await must(service.from("tenants").insert({ name: `${label} ${mark}`, slug: `inv-${mark}`, status: "active" }).select("id").single())).id;
  tenants.push(id);
  return id;
}

let tenantId;
let main;
let second;
let owner;
let desk;
let stylist;
let itemId;
let serviceId;
let staffId;
let customerId;

before(async () => {
  // no plan on record means every option is on
  tenantId = await business("Inventory");
  main = (await must(service.from("branches").select("id").eq("tenant_id", tenantId).eq("is_default", true).single())).id;
  second = (await must(service.from("branches").insert({ tenant_id: tenantId, name: "Second" }).select("id").single())).id;
  owner = await person(tenantId, "owner");
  desk = await person(tenantId, "receptionist");
  stylist = await person(tenantId, "staff");
  await must(owner.client.rpc("set_member_branches", { p_tenant_id: tenantId, p_profile_id: desk.userId, p_branch_ids: [second] }));

  const mark = randomUUID().slice(0, 8);
  serviceId = (await must(service.from("services").insert({ tenant_id: tenantId, name: "Colour", slug: `colour-${mark}`, duration_minutes: 60, price_cents: 5000 }).select("id").single())).id;
  staffId = (await must(service.from("staff_members").insert({ tenant_id: tenantId, full_name: "Second Stylist", branch_id: second }).select("id").single())).id;
  customerId = (await must(service.from("customers").insert({ tenant_id: tenantId, full_name: "Stock Customer", email: `stock-${mark}@example.test` }).select("id").single())).id;
});

after(async () => {
  for (const id of tenants) await service.from("tenants").delete().eq("id", id);
  for (const id of users) await service.auth.admin.deleteUser(id);
});

const stockAt = async (branchId) =>
  Number((await must(service.from("inventory_stock").select("quantity").eq("branch_id", branchId).eq("item_id", itemId).maybeSingle()))?.quantity ?? 0);

const change = (client, branchId, kind, quantity, note = null) =>
  client.rpc("record_inventory_change", { p_tenant_id: tenantId, p_branch_id: branchId, p_item_id: itemId, p_kind: kind, p_quantity: quantity, p_note: note });

test("only an owner or admin keeps the catalog, and names are unique among active items", async () => {
  const save = (client, name) => client.rpc("save_inventory_item", {
    p_tenant_id: tenantId, p_name: name, p_unit: "ml", p_unit_cost_cents: 2, p_reorder_level: 200,
  });
  assert.match((await save(desk.client, "Developer")).error?.message ?? "", /FORBIDDEN/);
  itemId = await must(save(owner.client, "Colour cream"));
  assert.match((await save(owner.client, " colour CREAM ")).error?.message ?? "", /inventory_item_exists/);
});

test("stock is never written directly, only through the functions", async () => {
  const direct = await owner.client.from("inventory_stock").insert({ tenant_id: tenantId, branch_id: main, item_id: itemId, quantity: 50 });
  assert.ok(direct.error, "wrote stock without the ledger");
  const ledger = await owner.client.from("inventory_movements").insert({ tenant_id: tenantId, branch_id: main, item_id: itemId, kind: "receive", quantity: 5, balance_after: 5 });
  assert.ok(ledger.error, "wrote a ledger line directly");
});

test("the front desk receives, adjusts and counts at its own branch only", async () => {
  assert.equal(await must(change(desk.client, second, "receive", 1000)), 1000);
  assert.match((await change(desk.client, main, "receive", 10)).error?.message ?? "", /branch_access_denied/);
  assert.match((await change(stylist.client, second, "receive", 10)).error?.message ?? "", /FORBIDDEN/);
  assert.match((await change(desk.client, second, "adjust", -50)).error?.message ?? "", /inventory_note_required/);
  assert.equal(await must(change(desk.client, second, "adjust", -50, "spilled")), 950);
  assert.match((await change(desk.client, second, "adjust", -5000, "lost")).error?.message ?? "", /inventory_insufficient/);
  assert.equal(await must(change(desk.client, second, "count", 900)), 900);

  const lines = await must(desk.client.from("inventory_movements").select("kind, quantity, balance_after").eq("item_id", itemId).order("created_at"));
  assert.deepEqual(lines.map((line) => [line.kind, Number(line.quantity), Number(line.balance_after)]), [
    ["receive", 1000, 1000], ["adjust", -50, 950], ["count", -50, 900],
  ]);
});

test("a transfer moves stock between branches and never below zero", async () => {
  const move = (client, quantity) => client.rpc("transfer_inventory", {
    p_tenant_id: tenantId, p_item_id: itemId, p_from_branch_id: second, p_to_branch_id: main, p_quantity: quantity,
  });
  assert.match((await move(owner.client, 5000)).error?.message ?? "", /inventory_insufficient/);
  assert.match((await move(desk.client, 100)).error?.message ?? "", /branch_access_denied/);
  await must(move(owner.client, 300));
  assert.equal(await stockAt(second), 600);
  assert.equal(await stockAt(main), 300);
  // the limited desk does not see the other branch's stock
  const seen = await must(desk.client.from("inventory_stock").select("branch_id").eq("item_id", itemId));
  assert.deepEqual(seen.map((row) => row.branch_id), [second]);
});

test("completing a visit uses its supplies at its branch once, and reopening it puts them back", async () => {
  await must(owner.client.rpc("set_service_supplies", { p_tenant_id: tenantId, p_service_id: serviceId, p_supplies: [{ item_id: itemId, quantity: 50 }] }));
  const starts = new Date(Date.now() - 2 * 3600000);
  const appointment = (await must(service.from("appointments").insert({
    tenant_id: tenantId, customer_id: customerId, staff_id: staffId, status: "in_service",
    starts_at: starts.toISOString(), ends_at: new Date(starts.getTime() + 3600000).toISOString(), total_cents: 5000,
  }).select("id").single())).id;
  await must(service.from("appointment_services").insert({ tenant_id: tenantId, appointment_id: appointment, service_id: serviceId, price_cents: 5000, duration_minutes: 60 }));
  const status = (value) => must(service.from("appointments").update({ status: value }).eq("id", appointment));

  await status("completed");
  assert.equal(await stockAt(second), 550);
  await status("in_service");
  assert.equal(await stockAt(second), 600);
  await status("completed");
  assert.equal(await stockAt(second), 550);
  assert.equal(await stockAt(main), 300);
});

test("archiving an item keeps its history and takes it off services", async () => {
  await must(owner.client.rpc("archive_inventory_item", { p_tenant_id: tenantId, p_item_id: itemId }));
  assert.deepEqual(await must(service.from("service_supplies").select("item_id").eq("service_id", serviceId)), []);
  assert.ok((await must(service.from("inventory_movements").select("id").eq("item_id", itemId))).length > 0);
  assert.match((await change(desk.client, second, "receive", 10)).error?.message ?? "", /inventory_item_not_found/);
});

test("a plan without inventory cannot use it", async () => {
  const other = await business("No inventory");
  const basic = (await must(service.from("subscription_tiers").select("id").eq("name", "Basic").single())).id;
  await must(service.from("subscriptions").insert({ tenant_id: other, tier_id: basic, status: "active" }));
  const boss = await person(other, "owner");
  const { error } = await boss.client.rpc("save_inventory_item", { p_tenant_id: other, p_name: "Towels", p_unit: "pcs", p_unit_cost_cents: 0, p_reorder_level: 0 });
  assert.match(error?.message ?? "", /inventory_not_in_plan/);
});
