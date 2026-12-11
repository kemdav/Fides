// database checks for "request changes" and resubmission.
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
const created = { users: [], applications: [] };

// the activity log points at a real account
const actor = await service.auth.admin.createUser({ email: `changes-admin-${randomUUID().slice(0, 8)}@example.test`, password: randomUUID(), email_confirm: true });
assert.equal(actor.error, null);
const ACTOR = actor.data.user.id;
created.users.push(ACTOR);

async function must(query) {
  const { data, error } = await query;
  assert.equal(error, null, error?.message);
  return data;
}

async function application() {
  const mark = randomUUID().slice(0, 8);
  const email = `changes-${mark}@example.test`;
  const { data, error } = await service.auth.admin.createUser({ email, password: randomUUID(), email_confirm: true });
  assert.equal(error, null);
  created.users.push(data.user.id);
  const row = await must(
    service
      .from("account_applications")
      .insert({
        reference_code: `FID-CHG-${mark}`,
        user_id: data.user.id,
        full_name: "Changes Applicant",
        email,
        phone: "09170000000",
        plan_code: "business",
        terms_accepted_at: new Date().toISOString(),
        consent_accepted_at: new Date().toISOString(),
      })
      .select("id")
      .single()
  );
  created.applications.push(row.id);
  return row.id;
}

const request = (id, hash, { documents = ["mayors_permit"], fields = [], days = 7, client = service } = {}) =>
  client.rpc("request_application_changes", {
    p_application_id: id,
    p_actor_id: ACTOR,
    p_actor_name: "Changes Admin",
    p_document_types: documents,
    p_business_fields: fields,
    p_note: "please send a readable copy",
    p_token_hash: hash,
    p_expires_at: new Date(Date.now() + days * 86_400_000).toISOString(),
  });

const upload = (id, type = "mayors_permit") => [
  { document_type: type, file_name: "permit.pdf", storage_path: `${id}/${type}-${randomUUID()}.pdf`, mime_type: "application/pdf", size_bytes: 100 },
];

const submit = (hash, documents, client = service, business = {}) =>
  client.rpc("submit_application_changes", { p_token_hash: hash, p_documents: documents, p_business: business });

async function withBusiness(id) {
  await must(
    service.from("application_businesses").insert({
      application_id: id,
      business_name: "Old Name",
      business_type: "Salon",
      established_year: 2020,
      street_address: "1 Old Street",
      city: "Old City",
      province: "Cebu",
      zip_code: "6000",
    })
  );
}

const statusOf = async (id) => (await must(service.from("account_applications").select("status").eq("id", id).single())).status;

after(async () => {
  await service.from("admin_activity_log").delete().in("application_id", created.applications);
  await service.from("admin_activity_log").delete().eq("actor", "Changes Admin");
  await service.from("rejected_accounts").delete().eq("rejected_by", "Changes Admin");
  await service.from("account_applications").delete().in("id", created.applications);
  for (const id of created.users) await service.auth.admin.deleteUser(id);
});

test("application identities accept current and legacy registration ID types", async () => {
  const applicationId = await application();
  const identity = service.from("application_identities");
  const types = [
    "passport", "philhealth",
    "drivers_license", "national_id", "sss_gsis",
    "drivers license", "national id", "sss gsis",
  ];

  for (const idType of types) {
    await must(identity.upsert({
      application_id: applicationId,
      owner_legal_name: "Changes Applicant",
      date_of_birth: "1990-01-01",
      id_type: idType,
    }, { onConflict: "application_id" }));
  }

  const { error } = await identity.update({ id_type: "unsupported" }).eq("application_id", applicationId);
  assert.equal(error?.code, "23514");
});

test("clients cannot read requests or call any of the functions", async () => {
  const id = await application();
  const hash = randomUUID();
  assert.ok((await anon.from("application_change_requests").select("*")).error, "table readable");
  assert.ok((await request(id, hash, { client: anon })).error, "request callable");
  assert.ok((await submit(hash, upload(id), anon)).error, "submit callable");
  assert.ok((await anon.rpc("renew_change_link", { p_application_id: id, p_token_hash: hash, p_expires_at: new Date().toISOString() })).error, "renew callable");
});

test("a request moves the application out of pending, and the upload brings it back once", async () => {
  const id = await application();
  const hash = randomUUID();
  assert.equal((await request(id, hash)).error, null);
  assert.equal(await statusOf(id), "changes_requested");
  assert.equal((await request(id, randomUUID())).error?.message, "APPLICATION_NOT_PENDING");

  assert.equal((await submit(hash, upload(id, "bir_registration"))).error?.message, "DOCUMENTS_MISMATCH");
  assert.equal((await submit(hash, [])).error?.message, "DOCUMENTS_MISMATCH");
  assert.equal(await statusOf(id), "changes_requested");

  assert.equal((await submit(hash, upload(id))).error, null);
  assert.equal(await statusOf(id), "pending");
  const [row] = await must(service.from("account_applications").select("resubmitted_at").eq("id", id));
  assert.ok(row.resubmitted_at);
  const documents = await must(service.from("application_documents").select("document_type").eq("application_id", id));
  assert.deepEqual(documents.map((document) => document.document_type), ["mayors_permit"]);

  assert.equal((await submit(hash, upload(id))).error?.message, "LINK_INVALID", "the link works once");
});

test("an expired link is refused until it is renewed, and the old one stays dead", async () => {
  const id = await application();
  const expired = randomUUID();
  assert.equal((await request(id, expired, { days: -1 })).error, null);
  assert.equal((await submit(expired, upload(id))).error?.message, "LINK_INVALID");

  const fresh = randomUUID();
  const renewed = await must(
    service.rpc("renew_change_link", { p_application_id: id, p_token_hash: fresh, p_expires_at: new Date(Date.now() + 86_400_000).toISOString() })
  );
  assert.equal(renewed, true);
  assert.equal((await submit(expired, upload(id))).error?.message, "LINK_INVALID");
  assert.equal((await submit(fresh, upload(id))).error, null);
});

test("an application waiting on its applicant can be rejected, which kills the link", async () => {
  const id = await application();
  const hash = randomUUID();
  assert.equal((await request(id, hash)).error, null);
  const rejected = await service.rpc("reject_application", { p_application_id: id, p_actor_id: ACTOR, p_actor_name: "Changes Admin", p_reason: "never answered the request" });
  assert.equal(rejected.error, null);
  assert.equal(await statusOf(id), "rejected");
  assert.equal((await submit(hash, upload(id))).error?.message, "LINK_INVALID");
});

test("an applicant can be asked to correct business details, and only those change", async () => {
  const id = await application();
  await withBusiness(id);
  const hash = randomUUID();
  assert.equal((await request(id, hash, { documents: [], fields: ["business_name", "city"] })).error, null);
  assert.equal(await statusOf(id), "changes_requested");

  assert.equal((await submit(hash, [], service, {})).error?.message, "DETAILS_MISMATCH", "every asked detail is needed");
  assert.equal((await submit(hash, [], service, { business_name: "New Name" })).error?.message, "DETAILS_MISMATCH");
  assert.equal((await submit(hash, [], service, { business_name: "New Name", city: "New City", province: "Bohol" })).error?.message, "DETAILS_MISMATCH", "nothing extra");
  assert.equal(await statusOf(id), "changes_requested");

  assert.equal((await submit(hash, [], service, { business_name: "New Name", city: "New City" })).error, null);
  assert.equal(await statusOf(id), "pending");
  const [row] = await must(service.from("application_businesses").select("business_name, city, province, street_address").eq("application_id", id));
  assert.deepEqual(row, { business_name: "New Name", city: "New City", province: "Cebu", street_address: "1 Old Street" });
  assert.equal((await submit(hash, [], service, { business_name: "Again", city: "Again" })).error?.message, "LINK_INVALID", "the link works once");
});

test("documents and details can be asked together, and a request must ask for something known", async () => {
  const id = await application();
  await withBusiness(id);
  assert.equal((await request(id, randomUUID(), { documents: [], fields: [] })).error?.message, "NOTHING_REQUESTED");
  assert.equal((await request(id, randomUUID(), { documents: [], fields: ["logo_path"] })).error?.message, "FIELD_UNKNOWN");

  const hash = randomUUID();
  assert.equal((await request(id, hash, { fields: ["established_year"] })).error, null);
  assert.equal((await submit(hash, upload(id), service, {})).error?.message, "DETAILS_MISMATCH");
  assert.equal((await submit(hash, [], service, { established_year: "2018" })).error?.message, "DOCUMENTS_MISMATCH");
  assert.equal((await submit(hash, upload(id), service, { established_year: "2018" })).error, null);
  const [row] = await must(service.from("application_businesses").select("established_year").eq("application_id", id));
  assert.equal(row.established_year, 2018);
});

test("only the server can list abandoned uploads, and a fresh upload is not one", async () => {
  const bucket = service.storage.from("application-documents");
  const path = `staged/${randomUUID()}/mayors_permit`;
  assert.equal((await bucket.upload(path, Buffer.from("%PDF-1.4"), { contentType: "application/pdf" })).error, null);
  try {
    const listed = await must(service.rpc("abandoned_uploads", { p_limit: 1000 }));
    assert.equal(listed.includes(path), false);
    assert.ok((await anon.rpc("abandoned_uploads", { p_limit: 1 })).error, "listing callable without signing in");
  } finally {
    await bucket.remove([path]);
  }
});

test("a typed document keeps its name from the request to the uploaded file", async () => {
  const id = await application();
  const hash = randomUUID();
  const ask = (documents, label) =>
    service.rpc("request_application_changes", {
      p_application_id: id,
      p_actor_id: ACTOR,
      p_actor_name: "Test Admin",
      p_document_types: documents,
      p_business_fields: [],
      p_note: null,
      p_token_hash: hash,
      p_expires_at: new Date(Date.now() + 86_400_000).toISOString(),
      p_other_label: label,
    });
  assert.ok((await ask(["mayors_permit"], "Pet grooming permit")).error, "a name needs its slot");
  assert.equal((await ask(["other_permit"], "Pet grooming permit")).error, null);
  assert.equal((await submit(hash, upload(id, "other_permit"))).error, null);
  const rows = await must(service.from("application_documents").select("label").eq("application_id", id).eq("document_type", "other_permit"));
  assert.deepEqual(rows, [{ label: "Pet grooming permit" }]);
  const log = await must(service.from("admin_activity_log").select("reason").eq("application_id", id).eq("action", "Changes requested"));
  assert.match(log[0].reason, /Pet grooming permit/);
});
