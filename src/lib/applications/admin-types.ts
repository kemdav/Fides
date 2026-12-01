export type SubmissionStatus = "pending" | "changes_requested" | "approved" | "rejected" | "suspended";

export type SubmissionDocument = {
  /** application_documents.id (null while the document has not been uploaded). */
  id: string | null;
  key: string;
  label: string;
  required: boolean;
  status: "uploaded" | "missing";
  fileName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  uploadedAt: string | null;
  meta: string;
};
