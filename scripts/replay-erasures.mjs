// after a database restore: erase again every customer the privacy ledger says was erased.
// a restore brings back data that was erased since the backup was taken, so run this right after one.
//   node --env-file=.env.local scripts/replay-erasures.mjs            (shows what would be erased)
//   node --env-file=.env.local scripts/replay-erasures.mjs --apply    (erases)
// prints ids and counts only, never personal data.
import { createClient } from "@supabase/supabase-js";

const BUCKET = "privacy-ledger";
const apply = process.argv.includes("--apply");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
if (!url || !secret) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (or run with --env-file=.env.local).");

process.stdout.write(`${apply ? "Applying to" : "Dry run against"} ${new URL(url).host}\n`);
const admin = createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } });
const storage = admin.storage.from(BUCKET);

async function listAll(path) {
  const found = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await storage.list(path, { limit: 100, offset });
    if (error) throw new Error(`could not list ${path || "the ledger"}: ${error.message}`);
    found.push(...data);
    if (data.length < 100) return found;
  }
}

let seen = 0;
let erased = 0;
let alreadyDone = 0;
let failed = 0;

for (const folder of await listAll("")) {
  for (const file of await listAll(folder.name)) {
    if (!file.name.endsWith(".json")) continue;
    const { data, error } = await storage.download(`${folder.name}/${file.name}`);
    if (error) throw new Error(`could not read ${folder.name}/${file.name}: ${error.message}`);
    const entry = JSON.parse(await data.text());
    seen += 1;
    if (!apply) continue;
    const result = await admin.rpc("replay_customer_erasure", { p_tenant_id: entry.tenantId, p_customer_id: entry.customerId });
    if (result.error) {
      failed += 1;
      process.stderr.write(`failed ${entry.tenantId}/${entry.customerId}: ${result.error.code ?? "unknown error"}\n`);
    } else if (result.data === null) alreadyDone += 1;
    else erased += 1;
  }
}

process.stdout.write(`${apply ? `Ledger entries: ${seen}. Erased again: ${erased}. Already erased or gone: ${alreadyDone}. Failed: ${failed}.` : `Ledger entries: ${seen}. Run again with --apply to erase them.`}\n`);
process.exitCode = failed > 0 ? 1 : 0;
