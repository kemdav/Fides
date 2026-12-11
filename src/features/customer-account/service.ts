import "server-only";
import { loadSessions } from "@/features/account-sessions";
import type { SessionView } from "@/features/account-sessions";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import type { CustomerProfileInput } from "./schema";
import * as queries from "./queries";
import type { AccountClient } from "./queries";

type Context = { userId: string; customerId: string; workspace: { id: string; name: string; slug: string } };

export type CustomerAccountView = CustomerProfileInput & {
  slug: string;
  workspace: string;
  email: string;
  emailVerified: boolean;
  photoUrl: string | null;
  authenticatorEnabled: boolean | null;
  /** null when the list could not be read */
  sessions: SessionView[] | null;
};

/** the signed-in person must hold the customer record of this business; the tenant never comes from the client */
export async function requireCustomer(client: AccountClient, slug: string): Promise<ActionResult<Context>> {
  const user = await queries.getAccountUser(client);
  if (!user) return fail("UNAUTHENTICATED", "Sign in to manage your account.");
  const workspace = await queries.findWorkspace(slug);
  if (!workspace?.active) return fail("NOT_FOUND", "This business is unavailable.");
  const customer = await queries.findCustomer(client, workspace.id, user.id);
  if (!customer) return fail("FORBIDDEN", "This account has no customer profile with this business.");
  return ok({ userId: user.id, customerId: customer.id, workspace });
}

export async function loadCustomerAccount(client: AccountClient, slug: string): Promise<ActionResult<CustomerAccountView>> {
  const access = await requireCustomer(client, slug);
  if (!access.ok) return access;
  const { userId, workspace } = access.value;
  const [user, customer, photoUrl, authenticatorEnabled, sessions] = await Promise.all([
    queries.getAccountUser(client),
    queries.findCustomer(client, workspace.id, userId),
    queries.getPhoto(client, userId),
    queries.getAuthenticatorStatus(client),
    loadSessions(client),
  ]);
  if (user?.id !== userId || !customer) return fail("UNAUTHENTICATED", "Sign in to manage your account.");
  return ok({
    slug: workspace.slug,
    workspace: workspace.name,
    name: customer.full_name.trim(),
    // the sign-in address is not edited here, so it always matches the auth account
    email: user.email ?? "",
    emailVerified: Boolean(user.email && user.email_confirmed_at),
    phone: customer.phone ?? "",
    birthday: customer.birthday ?? "",
    address: customer.address ?? "",
    photoUrl,
    authenticatorEnabled,
    sessions,
  });
}

export async function updateProfile(client: AccountClient, ctx: Context, input: CustomerProfileInput): Promise<ActionResult<null>> {
  const saved = await queries.saveCustomer(client, ctx.customerId, ctx.userId, input);
  return saved ? ok(null) : fail("INTERNAL", "Could not save your profile. Try again.");
}

export async function updatePhoto(client: AccountClient, ctx: Context, file: File): Promise<ActionResult<null>> {
  const head = Buffer.from(await file.slice(0, 12).arrayBuffer());
  const matchesType =
    (file.type === "image/jpeg" && head.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) ||
    (file.type === "image/png" && head.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
    (file.type === "image/webp" && head.toString("ascii", 0, 4) === "RIFF" && head.toString("ascii", 8, 12) === "WEBP");
  if (!matchesType) return fail("VALIDATION", "Choose a valid JPG, PNG, or WebP image.");
  return (await queries.uploadPhoto(client, ctx.userId, file)) ? ok(null) : fail("INTERNAL", "Could not save your photo. Try again.");
}
