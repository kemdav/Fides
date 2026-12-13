import "server-only";
import { loadSessions } from "@/features/account-sessions";
import type { SessionView } from "@/features/account-sessions";
import { loadVerificationPanel } from "@/features/business-verification/service";
import { toDataURL } from "qrcode";
import type { GroupView } from "@/features/business-verification/model";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { staffRoleLabels } from "@/lib/merchant/staff-profile";
import type { WorkspaceRole } from "@/lib/merchant/workspace-roles";
import { workspaceRoleFromLabel } from "@/lib/merchant/workspace-roles";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import type { EditableProfile, PasswordChange } from "./schema";
import type { TotpEnrollment } from "./queries";
import { profileMetadataSchema } from "./schema";
import * as queries from "./queries";
import { clearRecoveryCodes, issueRecoveryCodes, recoveryCodesLeft } from "./recovery";
import type { AccountClient } from "./queries";

type Context = { userId: string; role: WorkspaceRole; workspace: { id: string; name: string; slug: string } };
type AccountContext = ActionResult<Context>;
export type AccountView = EditableProfile & {
  slug: string;
  role: string;
  email: string;
  emailVerified: boolean;
  workspace: string;
  photoUrl: string | null;
  authenticatorEnabled: boolean | null;
  /** unused sign-in recovery codes. null when the authenticator is off or the count could not be read */
  recoveryCodesLeft: number | null;
  sessions: SessionView[] | null;
};

export async function requireAccount(client: AccountClient, slug: string): Promise<AccountContext> {
  const user = await queries.getAccountUser(client);
  if (!user) return fail("UNAUTHENTICATED", "Sign in to manage your account.");
  const workspace = await queries.findWorkspace(client, slug);
  if (!workspace) return fail("NOT_FOUND", "Workspace unavailable.");
  const access = await resolveTenantAccess(client, workspace.id);
  const role = workspaceRoleFromLabel(access?.role);
  if (access?.userId !== user.id || !role) return fail("FORBIDDEN", "Workspace unavailable.");
  return ok({ userId: user.id, role, workspace });
}

type AccountPageData = {
  account: AccountView;
  role: Context["role"];
  verificationGroups: GroupView[] | null;
};

export async function loadAccount(client: AccountClient, slug: string): Promise<ActionResult<AccountPageData>> {
  const access = await requireAccount(client, slug);
  if (!access.ok) return access;
  const { userId, role, workspace } = access.value;
  const [user, profile, photoUrl, authenticatorEnabled, sessions, verificationGroups] = await Promise.all([
    queries.getAccountUser(client),
    queries.findProfile(client, userId),
    queries.getPhoto(client, userId),
    queries.getAuthenticatorStatus(client),
    loadSessions(client),
    loadVerificationPanel(client, workspace.id).catch(() => null),
  ]);
  if (user?.id !== userId) return fail("UNAUTHENTICATED", "Sign in to manage your account.");
  const codesLeft = authenticatorEnabled ? await recoveryCodesLeft(userId).catch(() => null) : null;

  const email = user.email || profile?.email || "";
  const preferences = profileMetadataSchema.parse(user.user_metadata.merchant_account_profile);
  return ok({
    role,
    verificationGroups,
    account: {
      ...preferences,
      slug: workspace.slug,
      name: preferences.name || profile?.full_name?.trim() || email || "My Account",
      role: role === "owner" ? "Business owner" : staffRoleLabels[role],
      email,
      emailVerified: Boolean(user.email && user.email_confirmed_at),
      workspace: workspace.name,
      photoUrl,
      authenticatorEnabled,
      recoveryCodesLeft: codesLeft,
      sessions,
    },
  });
}

export async function updateProfile(client: AccountClient, input: EditableProfile, userId: string): Promise<ActionResult<null>> {
  return (await queries.saveProfile(client, userId, input)) ? ok(null) : fail("INTERNAL", "Could not save your profile. Try again.");
}

export async function updatePhoto(client: AccountClient, userId: string, file: File): Promise<ActionResult<null>> {
  const head = Buffer.from(await file.slice(0, 12).arrayBuffer());
  const matchesType =
    (file.type === "image/jpeg" && head.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) ||
    (file.type === "image/png" && head.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
    (file.type === "image/webp" && head.toString("ascii", 0, 4) === "RIFF" && head.toString("ascii", 8, 12) === "WEBP");
  if (!matchesType) return fail("VALIDATION", "Choose a valid JPG, PNG, or WebP image.");
  return (await queries.uploadPhoto(client, userId, file)) ? ok(null) : fail("INTERNAL", "Could not save your photo. Try again.");
}

export async function changePassword(client: AccountClient, userId: string, input: PasswordChange): Promise<ActionResult<null>> {
  const user = await queries.getAccountUser(client);
  if (user?.id !== userId || !user.email) return fail("UNAUTHENTICATED", "Sign in to manage your account.");
  if (!(await queries.passwordIsRight(user.email, input.currentPassword))) {
    return fail("VALIDATION", "Check your current password and try again.", { currentPassword: "Your current password is incorrect." });
  }

  let error = await queries.updatePassword(client, input);
  if (error === "insufficient_aal") {
    // the account has an authenticator, so the server sets the password and the merchant is signed straight back in
    error = await queries.setPassword(userId, input.newPassword);
    if (!error && !(await queries.signInAgain(client, user.email, input.newPassword))) {
      return fail("INTERNAL", "Your password was changed, but you need to sign in again.");
    }
  }
  if (!error) return ok(null);
  if (error === "weak_password" || error === "same_password") return fail("VALIDATION", "Choose a stronger, different password.");
  return fail("INTERNAL", "Could not change your password. Try again.");
}

export type AuthenticatorSetup = Pick<TotpEnrollment, "factorId" | "uri" | "secret"> & { qrCode: string };

export async function startAuthenticatorSetup(client: AccountClient, userId: string): Promise<ActionResult<AuthenticatorSetup>> {
  const user = await queries.getAccountUser(client);
  const factors = await queries.listTotpFactors(client);
  if (user?.id !== userId || !factors) return fail("INTERNAL", "Could not start the setup. Try again.");
  if (factors.some(({ verified }) => verified)) return fail("CONFLICT", "An authenticator app is already set up.");
  // an abandoned earlier setup would block a new one
  for (const factor of factors) await queries.removeUnverifiedFactor(client, factor.id);
  const enrollment = await queries.enrollTotp(client, user.email || "Fides account");
  if (!enrollment) return fail("INTERNAL", "Authenticator setup is unavailable right now. Try again later.");
  return ok({ ...enrollment, qrCode: await toDataURL(enrollment.uri, { margin: 1, width: 320 }) });
}

export async function confirmAuthenticator(client: AccountClient, factorId: string, code: string): Promise<ActionResult<null>> {
  const factors = await queries.listTotpFactors(client);
  if (!factors?.some(({ id, verified }) => id === factorId && !verified)) return fail("INVALID_STATE", "This setup expired. Start again.");
  return (await queries.verifyTotp(client, factorId, code))
    ? ok(null)
    : fail("VALIDATION", "That code is not right. Check the app and try again.", { code: "That code is not right. Check the app and try again." });
}

/** for business accounts, turning the authenticator on also hands out the recovery codes, shown once */
export async function confirmAuthenticatorWithCodes(client: AccountClient, userId: string, factorId: string, code: string): Promise<ActionResult<{ recoveryCodes: string[] }>> {
  const confirmed = await confirmAuthenticator(client, factorId, code);
  if (!confirmed.ok) return confirmed;
  try {
    return ok({ recoveryCodes: await issueRecoveryCodes(userId) });
  } catch {
    // the authenticator is on, and new codes can be made from the account screen
    return ok({ recoveryCodes: [] });
  }
}

export async function renewRecoveryCodes(client: AccountClient, userId: string, currentPassword: string): Promise<ActionResult<{ recoveryCodes: string[] }>> {
  const user = await queries.getAccountUser(client);
  if (user?.id !== userId || !user.email) return fail("UNAUTHENTICATED", "Sign in to manage your account.");
  if (!(await queries.getAuthenticatorStatus(client))) return fail("INVALID_STATE", "Set up an authenticator app first.");
  if (!(await queries.passwordIsRight(user.email, currentPassword))) {
    return fail("VALIDATION", "Your current password is incorrect.", { currentPassword: "Your current password is incorrect." });
  }
  try {
    return ok({ recoveryCodes: await issueRecoveryCodes(userId) });
  } catch {
    return fail("INTERNAL", "Could not make new recovery codes. Try again.");
  }
}

export async function disableAuthenticator(client: AccountClient, userId: string, currentPassword: string): Promise<ActionResult<null>> {
  const user = await queries.getAccountUser(client);
  if (user?.id !== userId || !user.email) return fail("UNAUTHENTICATED", "Sign in to manage your account.");
  if (!(await queries.passwordIsRight(user.email, currentPassword))) {
    return fail("VALIDATION", "Your current password is incorrect.", { currentPassword: "Your current password is incorrect." });
  }
  if (!(await queries.deleteAllTotpFactors(userId))) return fail("INTERNAL", "Could not turn off the authenticator app. Try again.");
  // the codes belong to the authenticator, so they go with it
  await clearRecoveryCodes(userId).catch(() => null);
  return ok(null);
}
