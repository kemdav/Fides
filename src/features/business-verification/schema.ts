import { z } from "zod";
import { DOCUMENT_KEYS, GROUP_CODES, VERIFICATION_FILE_LIMITS } from "./model";

const fileType = z.enum(VERIFICATION_FILE_LIMITS.types);
const documentType = z.enum(DOCUMENT_KEYS);
const fileTooBig = `Choose a file up to ${VERIFICATION_FILE_LIMITS.bytes / (1024 * 1024)} MB.`;

export const uploadTargetInput = z.object({
  documentType,
  type: fileType,
  size: z.number().int().positive().max(VERIFICATION_FILE_LIMITS.bytes, fileTooBig),
});

export const submitDocumentInput = uploadTargetInput.extend({
  path: z.string().min(1).max(300),
  name: z.string().trim().min(1).max(255),
});

export const capabilityInput = z.object({ capability: z.enum(GROUP_CODES) });

export const reviewInput = z
  .object({
    id: z.uuid(),
    decision: z.enum(["approve", "reject"]),
    reason: z.string().trim().max(500, "Keep the reason under 500 characters.").optional(),
  })
  .refine((value) => value.decision === "approve" || !!value.reason, {
    path: ["reason"],
    message: "Enter a reason so the merchant knows what to fix.",
  });

export const documentLinkInput = z.object({ id: z.uuid() });

export type UploadTargetInput = z.output<typeof uploadTargetInput>;
export type SubmitDocumentInput = z.output<typeof submitDocumentInput>;
export type ReviewInput = z.output<typeof reviewInput>;
