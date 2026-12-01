// errors services raise on purpose. the status says how the caller should answer.
import type { DocumentKey } from "../registration/options.ts";

export class ServiceError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "ServiceError";
    this.status = status;
  }
}

export class DocumentUploadError extends ServiceError {
  readonly key: DocumentKey;

  constructor(key: DocumentKey, message: string) {
    super(message, 422);
    this.key = key;
  }
}
