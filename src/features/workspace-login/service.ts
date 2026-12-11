import "server-only";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { looksLikeRecoveryCode, spendRecoveryCode } from "@/features/merchant-account/recovery";
import { createWorkspaceLoginClient, findWorkspaceForLogin, hasCustomerAccess, readStaffLoginStatus } from "./queries";
import type { WorkspaceLoginClient } from "./queries";
import type { WorkspaceLoginInput } from "./schema";

type WorkspaceSignInResult =
  | { ok: true; session: { access_token: string; refresh_token: string }; destination: "merchant" | "customer" }
  | { ok: false; code: "invalid-credentials" | "unverified-email" | "mfa-required" | "invalid-code" | "error"; error: string };

type Workspace = { id: string; status: string };
type Db = WorkspaceLoginClient;

/** an owner or admin, or staff whose account is still active, may use the business dashboard */
async function hasMerchantAccess(db: Db, workspace: Workspace): Promise<boolean> {
  const access = await resolveTenantAccess(db, workspace.id, { allowSuspended: true });
  if (!access) return false;
  const active = await readStaffLoginStatus(db, access.tenantId, access.userId);
  return active === true || (active === null && (access.role === "owner" || access.role === "admin"));
}

export type SignedInDestination = "merchant" | "customer" | null;

/** where someone who is already signed in belongs at this workspace, so the sign-in page can forward them */
export async function findSignedInDestination(db: Db, slug: string): Promise<SignedInDestination> {
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const workspace = await findWorkspaceForLogin(db, slug);
  if (!workspace) return null;
  if (await hasMerchantAccess(db, workspace)) return "merchant";
  return workspace.status === "active" && (await hasCustomerAccess(db, workspace.id, user.id)) ? "customer" : null;
}

/**
 * Checks the password and the access, then the authenticator code when the account has one.
 * Nothing is signed in until every step passes: without a code, an account that has an authenticator
 * only learns that one is needed, and the half-open session is closed again.
 */
export async function signInToWorkspace(
  input: WorkspaceLoginInput,
  preferCustomer: boolean,
  code: string | undefined,
  userAgent: string | undefined,
): Promise<WorkspaceSignInResult> {
  const db = createWorkspaceLoginClient(userAgent);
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
    const merchant = workspace ? await hasMerchantAccess(db, workspace) : false;
    const customer = workspace?.status === "active" && (preferCustomer || !merchant)
      ? await hasCustomerAccess(db, workspace.id, data.user.id)
      : false;
    if (!merchant && !customer) return { ok: false, code: "error", error: "This account does not have active access to this workspace." };
    if (preferCustomer && !customer) {
      return { ok: false, code: "error", error: "This account is a business workspace account. Sign in with a customer account, or return to booking to finish as a guest." };
    }

    const factors = await db.auth.mfa.listFactors();
    if (factors.error) return { ok: false, code: "error", error: "Could not check your sign-in security. Try again." };
    const authenticator = factors.data.totp[0];
    if (authenticator) {
      if (!code) return { ok: false, code: "mfa-required", error: "Enter the code from your authenticator app." };
      if (looksLikeRecoveryCode(code)) {
        // a recovery code stands in for the app once. the authenticator stays on for the next sign-in
        if (!(await spendRecoveryCode(data.user.id, code))) return { ok: false, code: "invalid-code", error: "That recovery code is not right or was already used." };
        accepted = true;
        return { ok: true, session: data.session, destination: customer ? "customer" : "merchant" };
      }
      const verified = await db.auth.mfa.challengeAndVerify({ factorId: authenticator.id, code });
      if (verified.error) return { ok: false, code: "invalid-code", error: "That code is not right. Check the app and try again." };
      accepted = true;
      return {
        ok: true,
        session: { access_token: verified.data.access_token, refresh_token: verified.data.refresh_token },
        destination: customer ? "customer" : "merchant",
      };
    }
    accepted = true;
    return { ok: true, session: data.session, destination: customer ? "customer" : "merchant" };
  } finally {
    if (!accepted) await db.auth.signOut({ scope: "local" }).catch(() => null);
  }
}
