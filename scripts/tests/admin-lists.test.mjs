// database checks for the views behind the paged admin lists.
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
const created = { users: [], applications: [], rejections: [] };
const VIEWS = ["admin_review_list", "admin_tenant_list"];

async function must(query) {
  const { data, error } = await query;
  assert.equal(error, null, error?.message);
  return data;
}

async function account() {
  const email = `lists-${randomUUID().slice(0, 8)}@example.test`;
  const password = `Aa1!${randomUUID()}`;
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
  assert.equal(error, null);
  created.users.push(data.user.id);
  return { id: data.user.id, email, password };
}

after(async () => {
  if (created.rejections.length) await service.from("rejected_accounts").delete().in("id", created.rejections);
  if (created.applications.length) await service.from("account_applications").delete().in("id", created.applications);
  for (const id of created.users) await service.auth.admin.deleteUser(id);
});

test("browsers cannot read the admin list views", async () => {
  const user = await account();
  const signedIn = createClient(url, publishable, options);
  assert.equal((await signedIn.auth.signInWithPassword({ email: user.email, password: user.password })).error, null);
  for (const view of VIEWS) {
    for (const client of [anon, signedIn]) {
      assert.ok((await client.from(view).select("*").limit(1)).error, `${view} must be server only`);
    }
  }
});

test("a submission is listed once under its tab, with the names the screens search", async () => {
  const owner = await account();
  const mark = randomUUID().slice(0, 8);
  const now = new Date().toISOString();
  const app = await must(
    service
      .from("account_applications")
      .insert({
        reference_code: `FID-LIST-${mark}`,
        user_id: owner.id,
        full_name: "List Applicant",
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
      business_name: `List, (Test) ${mark}`,
      business_type: "Salon",
      established_year: 2020,
      street_address: "1 Test Street",
      city: "Cebu City",
      province: "Cebu",
      zip_code: "6000",
    })
  );

  const find = () =>
    must(service.from("admin_review_list").select("id, erased, tab, business_name").or(`business_name.ilike."*List, (Test) ${mark}*"`));
  assert.deepEqual(await find(), [{ id: app.id, erased: false, tab: "pending", business_name: `List, (Test) ${mark}` }]);
  assert.deepEqual(await must(service.from("admin_tenant_list").select("application_id").eq("application_id", app.id)), []);

  // a history record of a live application is not listed a second time
  const history = await must(
    service
      .from("rejected_accounts")
      .insert({ application_id: app.id, email: owner.email, full_name: "List Applicant", rejection_reason: "test" })
      .select("id")
      .single()
  );
  created.rejections.push(history.id);
  assert.equal((await find()).length, 1);
  assert.deepEqual(await must(service.from("admin_review_list").select("id").eq("id", history.id)), []);

  // once the application is erased, the history record takes its place
  await must(service.from("account_applications").delete().eq("id", app.id));
  const erased = await must(service.from("admin_review_list").select("id, erased, tab").eq("email", owner.email));
  assert.deepEqual(erased, [{ id: history.id, erased: true, tab: "rejected" }]);
});
