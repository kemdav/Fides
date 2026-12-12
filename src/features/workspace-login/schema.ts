import { z } from "zod";
import { isWorkspaceSlug } from "@/lib/tenant/login-path";

export const workspaceLoginSchema = z.object({
  slug: z.string().refine(isWorkspaceSlug),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(1).max(1024),
});

/** the 6 digits from the app, or a recovery code such as ABCDE-FGH23 */
export const signInCodeSchema = z.string().trim().regex(/^([0-9]{6}|[A-Za-z2-9]{5}-?[A-Za-z2-9]{5})$/, "Enter the 6 digits from your app, or a recovery code.");

export type WorkspaceLoginInput = z.infer<typeof workspaceLoginSchema>;
export type WorkspaceLoginState =
  | { status: "default" }
  | { status: "field-error"; email?: string; fieldErrors: { email?: string; password?: string } }
  /** the password was right and the account has an authenticator app, so a code is needed. no session exists yet */
  | { status: "mfa-required"; email: string }
  | { status: "invalid-code"; email: string; message: string }
  | { status: "invalid-credentials" | "unverified-email" | "rate-limited" | "error"; email?: string; message: string };
