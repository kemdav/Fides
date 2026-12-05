import "server-only";
import { insertInquiry, readOpenTenantId } from "./queries";
import type { InquiryInput } from "./schema";

/** false when the business is not taking messages. the business is always found from its address */
export async function sendInquiry(input: InquiryInput): Promise<boolean> {
  const tenantId = await readOpenTenantId(input.slug);
  if (!tenantId) return false;
  await insertInquiry(tenantId, input);
  return true;
}
