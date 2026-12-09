import { ALL_DOCUMENTS, applicationDocumentsFor, documentByteLimit, documentTitle, namedDocumentTitle, type DocumentKey } from "../registration/options.ts";
import { DocumentUploadError } from "./errors.ts";
import type { ApplicationDocumentRow } from "../../types/database.helpers.ts";
import type { SubmissionDocument } from "./admin-types.ts";

export function initialsOf(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "?"
  );
}

function formatSize(bytes: number | null): string {
  if (!bytes) return "—";
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function mimeLabel(mime: string | null): string {
  if (mime === "application/pdf") return "PDF";
  if (mime === "image/png") return "PNG";
  if (mime === "image/jpeg") return "JPG";
  return "File";
}

export function buildDocumentList(
  rows: ApplicationDocumentRow[],
  businessType: string,
  /** true for applications sent after the back of the id was added to the form */
  needsIdBack = false
): SubmissionDocument[] {
  const byType = new Map(rows.map((row) => [row.document_type, row]));
  const requiredKeys = new Set<string>(
    applicationDocumentsFor(businessType)
      .filter(({ key }) => key !== "government_id_back" || needsIdBack || byType.has(key))
      .map(({ key }) => key)
  );
  const list: SubmissionDocument[] = ALL_DOCUMENTS.filter(({ key }) => byType.has(key) || requiredKeys.has(key)).map((doc) => {
    const row = byType.get(doc.key);
    const uploaded = Boolean(row?.storage_path);
    return {
      id: row?.id ?? null,
      key: doc.key,
      label: namedDocumentTitle(doc.key, row?.label),
      required: requiredKeys.has(doc.key),
      status: uploaded ? "uploaded" : "missing",
      fileName: row?.file_name ?? null,
      mimeType: row?.mime_type ?? null,
      sizeBytes: row?.size_bytes ?? null,
      uploadedAt: row?.created_at ?? null,
      meta: uploaded ? `${formatSize(row?.size_bytes ?? null)} · ${mimeLabel(row?.mime_type ?? null)}` : "Not uploaded",
    };
  });
  // rows with a type that is no longer in the catalog are still shown, never hidden.
  for (const row of rows) {
    if (ALL_DOCUMENTS.some((doc) => doc.key === row.document_type)) continue;
    list.push({
      id: row.id,
      key: row.document_type,
      label: row.document_type,
      required: false,
      status: row.storage_path ? "uploaded" : "missing",
      fileName: row.file_name,
      mimeType: row.mime_type,
      sizeBytes: row.size_bytes,
      uploadedAt: row.created_at,
      meta: `${formatSize(row.size_bytes)} · ${mimeLabel(row.mime_type)}`,
    });
  }
  return list;
}

export type PreparedDocument = {
  key: DocumentKey;
  file: File;
  bytes: Buffer;
  mime: "application/pdf" | "image/jpeg" | "image/png";
  extension: "pdf" | "jpg" | "png";
};

/** the real file type from its first bytes: the browser's mime type is never trusted */
function sniffDocument(bytes: Buffer): Pick<PreparedDocument, "mime" | "extension"> | null {
  if (bytes.length >= 5 && bytes.subarray(0, 5).toString("latin1") === "%PDF-") return { mime: "application/pdf", extension: "pdf" };
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { mime: "image/png", extension: "png" };
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mime: "image/jpeg", extension: "jpg" };
  return null;
}

export async function prepareDocument(key: DocumentKey, file: File): Promise<PreparedDocument> {
  const title = documentTitle(key);
  const limit = documentByteLimit(key);
  if (file.size > limit) throw new DocumentUploadError(key, `${title} must be ${limit / (1024 * 1024)} MB or smaller.`);
  const bytes = Buffer.from(await file.arrayBuffer());
  const kind = sniffDocument(bytes);
  if (!kind) throw new DocumentUploadError(key, `${title} must be a PDF, JPG or PNG file.`);
  return { key, file, bytes, ...kind };
}

export function safeFileName(name: string): string {
  const cleaned = name.replace(/[\u0000-\u001f\\/]/g, "_").trim();
  return (cleaned || "document").slice(0, 180);
}
