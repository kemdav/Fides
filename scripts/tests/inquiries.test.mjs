// database checks for storefront inquiries.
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
const anon = createClient(url, publishable, options);
const topic = `Inquiry test ${Date.now()}`;
let tenantId;

before(async () => {
  const mark = randomUUID().slice(0, 8);
  const tenant = await service.from("tenants").insert({ name: "Inquiry Test", slug: `inquiry-test-${mark}`, status: "active" }).select("id").single();
  assert.equal(tenant.error, null, tenant.error?.message);
  tenantId = tenant.data.id;
});

after(async () => {
  await service.from("notifications").delete().eq("payload->>topic", topic);
  await service.from("inquiries").delete().eq("topic", topic);
  if (tenantId) await service.from("tenants").delete().eq("id", tenantId);
});

test("visitors cannot write inquiries directly, and the server's are length checked", async () => {
  const row = { tenant_id: tenantId, name: "Test visitor", email: "visitor@example.test", topic, message: "Hello" };

  assert.ok((await anon.from("inquiries").insert(row)).error, "the public key cannot insert");
  assert.equal((await service.from("inquiries").insert(row)).error, null);
  assert.ok((await service.from("inquiries").insert({ ...row, message: "x".repeat(2001) })).error, "an oversized message is refused");
});
