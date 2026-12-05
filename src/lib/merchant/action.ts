import "server-only";
import { z } from "zod";
import { logError } from "@/lib/log";
import { codeForStatus, fail, fieldErrorsFrom, ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";
import { resolveTenantAccess, type TenantAccess } from "./access";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const withTenant = <S extends z.ZodType>(schema: S) => z.object({ tenantId: z.uuid() }).and(schema);

/** The shared guard for merchant server actions: valid input, then a tenant the signed-in user belongs to. */
export async function merchantAction<S extends z.ZodType, T>(
  name: string,
  schema: S,
  raw: unknown,
  work: (input: z.output<S>, access: TenantAccess, supabase: Supabase) => Promise<T>
): Promise<ActionResult<T>> {
  try {
    const supabase = await createClient();
    const parsed = withTenant(schema).safeParse(raw);
    if (!parsed.success) {
      return fail("VALIDATION", parsed.error.issues[0]?.message ?? "Check the details and try again.", fieldErrorsFrom(parsed.error.issues));
    }
    const access = await resolveTenantAccess(supabase, parsed.data.tenantId);
    if (!access) return fail("UNAUTHENTICATED", "Your session has expired. Please log in again.");
    return ok(await work(parsed.data, access, supabase));
  } catch (error) {
    if (error instanceof Error && error.name === "ServiceError" && "status" in error && typeof error.status === "number") {
      return fail(codeForStatus(error.status), error.message);
    }
    logError(`merchant.${name}`, error);
    return fail("INTERNAL", "Something went wrong. Please try again.");
  }
}
