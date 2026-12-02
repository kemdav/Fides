// database checks for the support inbox. local stack only: supabase db reset && npm run test:db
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
const mark = randomUUID().slice(0, 8);
const message = { name: "Test Visitor", email: `visitor-${mark}@example.test`, topic: "General", message: "Hello, I have a question about plans." };
let userId = null;

after(async () => {
  await service.from("support_messages").delete().eq("email", message.email);
  if (userId) await service.auth.admin.deleteUser(userId);
});

test("only the server can read or write support messages", async () => {
  const email = `support-${mark}@example.test`;
  const password = `Aa1!${randomUUID()}`;
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true });
  assert.equal(created.error, null);
  userId = created.data.user.id;
  const signedIn = createClient(url, publishable, options);
  assert.equal((await signedIn.auth.signInWithPassword({ email, password })).error, null);

  for (const client of [anon, signedIn]) {
    assert.ok((await client.from("support_messages").insert(message)).error, "a visitor cannot write the table directly");
    assert.ok((await client.from("support_messages").select("id").limit(1)).error, "a visitor cannot read the table");
  }

  assert.equal((await service.from("support_messages").insert(message)).error, null);
  const { data } = await service.from("support_messages").select("status").eq("email", message.email).single();
  assert.equal(data.status, "new");
});

test("a message must be real: a name, an address and enough to read", async () => {
  for (const bad of [{ ...message, name: "" }, { ...message, message: "short" }, { ...message, topic: "x".repeat(61) }, { ...message, message: "x".repeat(2001) }]) {
    assert.ok((await service.from("support_messages").insert(bad)).error);
  }
  assert.ok((await service.from("support_messages").update({ status: "spam" }).eq("email", message.email)).error, "only the known states are allowed");
});
