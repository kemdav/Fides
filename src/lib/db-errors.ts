import { logError } from "./log.ts";

export type DbError = { code?: string; message: string };

/** what the suspension trigger raises. it shares its code with row level security, so it is matched by text */
const SUSPENDED = "This business is suspended.";

const BY_CODE: Record<string, string> = {
  "23505": "A record with these details already exists.",
  "23503": "This record is linked to other records, so the change cannot be made.",
  "23514": "Some details are not allowed. Check them and try again.",
  "22001": "Some text is too long. Shorten it and try again.",
};

/**
 * The text a person may see for a database failure. Only messages our own functions raise are
 * passed through. Anything else would expose table and column names, so it is logged instead.
 */
export function dbErrorMessage(scope: string, error: DbError | null | undefined, fallback: string): string {
  if (!error) return fallback;
  if (error.code === "P0001") return error.message.replace(/^[A-Z0-9_]+:\s*/, "").trim() || fallback;
  if (error.message.startsWith(SUSPENDED)) return error.message;
  logError(scope, new Error(`${error.code ?? "unknown"}: ${error.message}`));
  return BY_CODE[error.code ?? ""] ?? fallback;
}
