import "server-only";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { createWorkspaceLoginClient, findWorkspaceForLogin, hasCustomerAccess, readStaffLoginStatus } from "./queries";
import type { WorkspaceLoginInput } from "./schema";

type WorkspaceSignInResult =
  | { ok: true; session: { access_token: string; refresh_token: string }; destination: "merchant" | "customer" }
  | { ok: false; code: "invalid-credentials" | "unverified-email" | "error"; error: string };

export async function signInToWorkspace(input: WorkspaceLoginInput, preferCustomer = false): Promise<WorkspaceSignInResult> {
  const db = createWorkspaceLoginClient();
  const { data, error } = await db.auth.signInWithPassword({ email: input.email, password: input.password });
  if (error || !data.user || !data.session) {
    if (error?.code === "email_not_confirmed") {
      return { ok: false, code: "unverified-email", error: "Verify your email before signing in." };
    }
    return { ok: false, code: "invalid-credentials", error: "The email or password is incorrect." };
  }

  let accepted = false;
  try {
    const workspace = await findWorkspaceForLogin(db, input.slug);
    const access = workspace ? await resolveTenantAccess(db, workspace.id, { allowSuspended: true }) : null;
    let merchant = false;
    if (access) {
      const active = await readStaffLoginStatus(db, access.tenantId, access.userId);
      merchant = active === true || (active === null && (access.role === "owner" || access.role === "admin"));
    }
    const customer = workspace?.status === "active" && (preferCustomer || !merchant)
      ? await hasCustomerAccess(db, workspace.id, data.user.id)
      : false;
    accepted = merchant || customer;
    if (!accepted) return { ok: false, code: "error", error: "This account does not have active access to this workspace." };
    return { ok: true, session: data.session, destination: customer ? "customer" : "merchant" };
  } finally {
    if (!accepted) await db.auth.signOut({ scope: "local" }).catch(() => null);
  }
}
