// database checks for the security events in the admin audit log.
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
const actorName = `Security Test ${randomUUID().slice(0, 8)}`;
let userId = null;

after(async () => {
  await service.from("admin_activity_log").delete().eq("actor", actorName);
  if (userId) await service.auth.admin.deleteUser(userId);
});

test("only the server writes security events, and they are filed under the platform", async () => {
  const created = await service.auth.admin.createUser({ email: `security-${randomUUID().slice(0, 8)}@example.test`, password: `Aa1!${randomUUID()}`, email_confirm: true });
  assert.equal(created.error, null);
  userId = created.data.user.id;

  const args = { p_actor_id: userId, p_actor_name: actorName, p_action: "Signed in", p_reason: "Password" };
  assert.ok((await anon.rpc("log_admin_event", args)).error, "visitors cannot write the log");
  assert.equal((await service.rpc("log_admin_event", args)).error, null);

  const { data, error } = await service.from("admin_activity_log").select("category, application_id, business_name, reason").eq("actor", actorName).single();
  assert.equal(error, null);
  assert.deepEqual(data, { category: "security", application_id: null, business_name: "Fides platform", reason: "Password" });
});
