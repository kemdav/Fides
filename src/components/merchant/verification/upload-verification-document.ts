import { requestVerificationUploadAction, submitVerificationDocumentAction } from "@/app/actions/business-verification";
import { VERIFICATION_FILE_LIMITS, type VerificationDocumentKey } from "@/features/business-verification/model";

const MAX_MB = VERIFICATION_FILE_LIMITS.bytes / (1024 * 1024);

export function checkVerificationFile(file: File): string | null {
  if (!(VERIFICATION_FILE_LIMITS.types as readonly string[]).includes(file.type)) return "Choose a PDF, JPG or PNG file.";
  if (file.size === 0) return "This file is empty. Choose another file.";
  if (file.size > VERIFICATION_FILE_LIMITS.bytes) return `Choose a file up to ${MAX_MB} MB.`;
  return null;
}

function put(url: string, file: File, onProgress: (percent: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.timeout = 120_000;
    const fail = () => reject(new Error("The upload failed. Please try again."));
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : fail());
    xhr.onerror = fail;
    xhr.ontimeout = fail;
    xhr.onabort = fail;
    const body = new FormData();
    body.append("cacheControl", "0");
    body.append("", file);
    xhr.send(body);
  });
}

export async function uploadVerificationDocument(
  tenantId: string,
  documentType: VerificationDocumentKey,
  file: File,
  onProgress: (percent: number) => void
): Promise<string> {
  const invalid = checkVerificationFile(file);
  if (invalid) throw new Error(invalid);

  const target = await requestVerificationUploadAction({ tenantId, documentType, type: file.type, size: file.size });
  if (!target.ok) throw new Error(target.error);
  await put(target.value.url, file, onProgress);

  const saved = await submitVerificationDocumentAction({
    tenantId,
    documentType,
    type: file.type,
    size: file.size,
    name: file.name,
    path: target.value.path,
  });
  if (!saved.ok) throw new Error(saved.error);
  return saved.value.message;
}
