// uploads a placeholder PDF for every demo document that supabase/seed.sql lists, so the
// admin verification screen can open them. local stack only: npm run seed:documents
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { logError, logInfo } from "../src/lib/log.ts";

config({ path: ".env.local", quiet: true });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";

const BUCKET = "application-documents";

/** a one-page PDF with a line of text and a valid cross-reference table */
function placeholderPdf(label) {
  const text = `BT /F1 12 Tf 20 80 Td (${label.replace(/[()\\]/g, "")}) Tj ET BT /F1 9 Tf 20 55 Td (Demo document for local testing only) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 150] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, "latin1");
}

try {
  if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
    logError("cli.seed-documents.local-supabase-required");
    process.exit(1);
  }

  const client = createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await client.from("application_documents").select("storage_path, file_name").like("storage_path", "%-demo.pdf");
  if (error) throw error;

  for (const row of data ?? []) {
    const result = await client.storage.from(BUCKET).upload(row.storage_path, placeholderPdf(row.file_name ?? "Document"), { contentType: "application/pdf", upsert: true });
    if (result.error) throw result.error;
  }
  logInfo("cli.seed-documents.completed");
} catch (error) {
  logError("cli.seed-documents.failed", error);
  process.exitCode = 1;
}
