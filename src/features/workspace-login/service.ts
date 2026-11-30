import "server-only";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { createWorkspaceLoginClient, findActiveWorkspace, readStaffLoginStatus } from "./queries";
import type { WorkspaceLoginInput } from "./schema";

type WorkspaceSignInResult =
  | { ok: true; session: { access_token: string; refresh_token: string } }
  | { ok: false; error: string };

export async function signInToWorkspace(input: WorkspaceLoginInput): Promise<WorkspaceSignInResult> {
  const db = createWorkspaceLoginClient();
  const { data, error } = await db.auth.signInWithPassword({ email: input.email, password: input.password });
  if (error || !data.user || !data.session) {
    return { ok: false, error: "The email or password is incorrect." };
  }

  let accepted = false;
  try {
    const tenantId = await findActiveWorkspace(db, input.slug);
    const access = tenantId ? await resolveTenantAccess(db, tenantId) : null;
    if (access) {
      const active = await readStaffLoginStatus(db, access.tenantId, access.userId);
      accepted = active === true || (active === null && (access.role === "owner" || access.role === "admin"));
    }
    if (!accepted) return { ok: false, error: "This account does not have active access to this workspace." };
    return { ok: true, session: data.session };
  } finally {
    if (!accepted) await db.auth.signOut({ scope: "local" }).catch(() => null);
  }
}
