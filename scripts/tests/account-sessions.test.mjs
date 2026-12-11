import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(url).hostname), "session tests require local Supabase");

const auth = { autoRefreshToken: false, persistSession: false };
const admin = createClient(url, secret, { auth });
const makeClient = (userAgent) => createClient(url, publishable, { auth, global: { headers: { "User-Agent": userAgent } } });

async function must(query) {
  const { data, error } = await query;
  assert.equal(error, null, error?.code);
  return data;
}

async function createTestUser(t) {
  const email = `sessions-${randomUUID()}@example.test`;
  const password = randomUUID();
  const { user } = await must(admin.auth.admin.createUser({ email, password, email_confirm: true }));
  t.after(() => must(admin.auth.admin.deleteUser(user.id)));
  return { email, password };
}

test("session lists and revocation are scoped to the signed-in account", async (t) => {
  const account = await createTestUser(t);
  const anotherAccount = await createTestUser(t);
  const first = makeClient("Fides session fixture desktop");
  const second = makeClient("Fides session fixture mobile");
  const unrelated = makeClient("Fides session fixture unrelated");
  const anonymous = makeClient("Fides session fixture anonymous");

  await must(first.auth.signInWithPassword(account));
  await must(second.auth.signInWithPassword(account));
  await must(unrelated.auth.signInWithPassword(anotherAccount));

  const [current, other] = await must(first.rpc("list_own_sessions"));
  assert.ok(current?.is_current);
  assert.equal(other?.is_current, false);
  assert.equal(current.user_agent, "Fides session fixture desktop");
  assert.equal(other.user_agent, "Fides session fixture mobile");
  assert.deepEqual((await must(second.rpc("list_own_sessions"))).map(({ id, is_current }) => [id, is_current]), [
    [other.id, true], [current.id, false],
  ]);

  const [unrelatedSession] = await must(unrelated.rpc("list_own_sessions"));
  assert.ok(unrelatedSession?.is_current);
  assert.ok((await anonymous.rpc("list_own_sessions")).error);
  assert.equal(await must(first.rpc("revoke_own_session", { p_session_id: unrelatedSession.id })), false);
  assert.equal(await must(first.rpc("revoke_own_session", { p_session_id: current.id })), false);
  assert.equal(await must(first.rpc("revoke_own_session", { p_session_id: other.id })), true);
  assert.ok((await second.auth.refreshSession()).error);
  assert.deepEqual((await must(first.rpc("list_own_sessions"))).map(({ id }) => id), [current.id]);

  await must(second.auth.signInWithPassword(account));
  await must(first.auth.signOut({ scope: "others" }));
  assert.ok((await second.auth.refreshSession()).error);
  assert.deepEqual((await must(first.rpc("list_own_sessions"))).map(({ id }) => id), [current.id]);
  assert.deepEqual((await must(unrelated.rpc("list_own_sessions"))).map(({ id }) => id), [unrelatedSession.id]);
});
