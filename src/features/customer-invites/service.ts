import "server-only";
import { readAccountByPassword } from "./queries";

/**
 * The id of the account for this email, only when the password given is already its password.
 * The business that sent an invite can open the link too, so the link alone must never change
 * or take over an account that exists.
 */
export async function existingAccountId(email: string, password: string): Promise<string | null> {
  return readAccountByPassword(email, password);
}
