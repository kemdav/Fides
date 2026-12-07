import { BUSINESS_DOCUMENTS, type BusinessDocumentKey } from "../../lib/registration/document-requirements.ts";

export const VERIFICATION_GROUPS = [
  {
    code: "invoicing_bir",
    title: "Invoicing & BIR Tax Exports",
    capability: "Invoicing and BIR tax exports",
    documents: ["authority_to_print", "service_invoices", "books_of_accounts"],
  },
  {
    code: "public_storefront",
    title: "Public Storefront & Online Payouts",
    capability: "Public storefront and online payouts",
    documents: ["proof_of_address", "barangay_clearance", "community_tax", "zoning_clearance", "fire_safety"],
  },
  {
    code: "staff_health",
    title: "Staff Health & Regulated Services",
    capability: "Staff health and regulated services",
    documents: ["health_cards", "pathogen_training"],
  },
] as const satisfies readonly { code: string; title: string; capability: string; documents: readonly BusinessDocumentKey[] }[];

export type VerificationGroupCode = (typeof VERIFICATION_GROUPS)[number]["code"];
export type VerificationDocumentKey = (typeof VERIFICATION_GROUPS)[number]["documents"][number];
export type ReviewStatus = "pending" | "approved" | "rejected";
export type DocumentStatus = ReviewStatus | "not_submitted";

export const GROUP_CODES = VERIFICATION_GROUPS.map(({ code }) => code) as [VerificationGroupCode, ...VerificationGroupCode[]];
export const DOCUMENT_KEYS = VERIFICATION_GROUPS.flatMap(({ documents }) => documents) as [VerificationDocumentKey, ...VerificationDocumentKey[]];

export const VERIFICATION_FILE_LIMITS = {
  bytes: 50 * 1024 * 1024,
  types: ["application/pdf", "image/jpeg", "image/png"],
} as const;

export type SubmittedDocument = {
  id: string;
  documentType: string;
  status: ReviewStatus;
  rejectionReason: string | null;
  fileName: string;
  updatedAt: string;
};

export type DocumentView = {
  key: VerificationDocumentKey;
  title: string;
  hint: string;
  status: DocumentStatus;
  rejectionReason: string | null;
  fileName: string | null;
  updatedAt: string | null;
};

export type GroupView = {
  code: VerificationGroupCode;
  title: string;
  capability: string;
  documents: DocumentView[];
  unlocked: boolean;
  enabled: boolean;
  missing: string[];
};

const details = new Map(BUSINESS_DOCUMENTS.map(({ key, title, hint }) => [key, { title, hint }]));

export function documentTitle(key: string): string {
  return details.get(key as BusinessDocumentKey)?.title ?? key;
}

export function groupOfDocument(key: string): VerificationGroupCode | null {
  return VERIFICATION_GROUPS.find(({ documents }) => (documents as readonly string[]).includes(key))?.code ?? null;
}

export function buildGroups(rows: readonly SubmittedDocument[], enabled: ReadonlySet<string>): GroupView[] {
  const byType = new Map(rows.map((row) => [row.documentType, row]));
  return VERIFICATION_GROUPS.map((group) => {
    const documents = group.documents.map((key): DocumentView => {
      const row = byType.get(key);
      return {
        key,
        title: documentTitle(key),
        hint: details.get(key)?.hint ?? "",
        status: row?.status ?? "not_submitted",
        rejectionReason: row?.status === "rejected" ? row.rejectionReason : null,
        fileName: row?.fileName ?? null,
        updatedAt: row?.updatedAt ?? null,
      };
    });
    const missing = documents.filter(({ status }) => status !== "approved").map(({ title }) => title);
    return {
      code: group.code,
      title: group.title,
      capability: group.capability,
      documents,
      unlocked: missing.length === 0,
      enabled: missing.length === 0 && enabled.has(group.code),
      missing,
    };
  });
}

export function lockMessage(group: Pick<GroupView, "capability" | "missing">): string {
  return `${group.capability} stays locked until these documents are approved: ${group.missing.join(", ")}.`;
}

export const STATUS_LABELS: Record<DocumentStatus, string> = {
  not_submitted: "Not submitted",
  pending: "Pending review",
  approved: "Approved",
  rejected: "Rejected",
};

export type ReviewItem = {
  id: string;
  tenantName: string;
  tenantSlug: string;
  documentType: string;
  title: string;
  groupTitle: string;
  fileName: string;
  status: ReviewStatus;
  rejectionReason: string | null;
  updatedAt: string;
};
