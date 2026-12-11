"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { signInCodeInput } from "@/features/admin-account/schema";
import { logAdminEvent } from "@/features/activity/service";
import { completePasswordReset, requestResetCode, ResetError } from "@/lib/auth/password-reset";
import { registrationPasswordRules } from "@/lib/registration/schema";
import { spendSignInRecoveryCode, verifySignIn } from "@/features/admin-account/service";
import { clearRecoveryPass, grantRecoveryPass } from "@/lib/admin/recovery-pass";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

export type AdminLoginState = {
  status: "idle" | "field-error" | "invalid" | "not-admin" | "rate-limited" | "mfa" | "mfa-invalid" | "mfa-expired";
  email: string;
  fieldErrors?: { email?: string; password?: string };
};

const credentials = z.object({
  email: z.string().trim().pipe(z.email("Enter your administrator email.")),
  password: z.string().min(1, "Enter your password.").max(200, "Enter your password."),
});

export async function adminLogin(_previous: AdminLoginState, formData: FormData): Promise<AdminLoginState> {
  const email = String(formData.get("email") ?? "").trim();

  const parsed = credentials.safeParse({ email, password: String(formData.get("password") ?? "") });
  if (!parsed.success) {
    const errors = z.flattenError(parsed.error).fieldErrors;
    return { status: "field-error", email, fieldErrors: { email: errors.email?.[0], password: errors.password?.[0] } };
  }

  if (
    await limitByClient("admin-login-ip", { limit: 12, windowMs: MINUTES }) ||
    await limitByClient("admin-login", { limit: 6, windowMs: MINUTES }, email)
  ) return { status: "rate-limited", email };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) return { status: "invalid", email };

  // a valid password is not enough: the account must be an active platform admin.
  // saying so only after the right password tells nothing the business sign-in would not, and points them there
  const { data: admin } = await supabase
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", data.user.id)
    .eq("active", true)
    .maybeSingle();
  if (!admin) {
    await supabase.auth.signOut({ scope: "local" });
    return { status: "not-admin", email };
  }

  // a password alone is not enough for an account with two-step verification
  const { data: assurance } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assurance?.nextLevel === "aal2") return { status: "mfa", email };

  await logAdminEvent(data.user.id, "Signed in", "Password");
  revalidatePath("/", "layout");
  redirect("/admin");
}

/** the second step: the six digits from the authenticator app, for a session that has passed the password */
export async function adminVerifyCode(previous: AdminLoginState, formData: FormData): Promise<AdminLoginState> {
  const email = previous.email;
  const parsed = signInCodeInput.safeParse({ code: String(formData.get("code") ?? "") });
  if (!parsed.success) return { status: "mfa-invalid", email };

  if (await limitByClient("admin-mfa-ip", { limit: 20, windowMs: 5 * MINUTES }) || await limitByClient("admin-mfa", { limit: 8, windowMs: 5 * MINUTES }, email)) {
    return { status: "rate-limited", email };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { status: "mfa-expired", email };
  // six digits come from the app. anything else is tried as a recovery code
  if (/^[0-9]{6}$/.test(parsed.data.code)) {
    if (!(await verifySignIn(parsed.data.code))) return { status: "mfa-invalid", email };
    await logAdminEvent(user.id, "Signed in", "Password and authenticator code");
    revalidatePath("/", "layout");
    redirect("/admin");
  }
  if (!(await spendSignInRecoveryCode(user.id, parsed.data.code))) return { status: "mfa-invalid", email };
  await grantRecoveryPass(supabase, user.id);
  await logAdminEvent(user.id, "Signed in", "Password and a recovery code");
  revalidatePath("/", "layout");
  redirect("/admin/account?recovered=1");
}

export async function adminLogout(): Promise<void> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) await logAdminEvent(user.id, "Signed out");
  await supabase.auth.signOut({ scope: "local" });
  await clearRecoveryPass();
  revalidatePath("/", "layout");
  redirect("/admin/login");
}

export type AdminResetResult = { ok: true } | { ok: false; error: string };

const resetEmail = z.string().trim().min(1, "Enter your administrator email.").pipe(z.email("Enter a valid email address."));
const TOO_MANY: AdminResetResult = { ok: false, error: "Too many attempts. Please wait a few minutes and try again." };

/** emails a reset code to an administrator. the answer is the same whether or not the address belongs to one */
export async function adminSendResetCodeAction(email: string): Promise<AdminResetResult> {
  const parsed = resetEmail.safeParse(email);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Enter a valid email address." };
  if (await limitByClient("admin-reset-ip", { limit: 6, windowMs: 15 * MINUTES }) || await limitByClient("admin-reset", { limit: 3, windowMs: 15 * MINUTES }, parsed.data)) return TOO_MANY;
  try {
    await requestResetCode(parsed.data, "admin");
    return { ok: true };
  } catch (error) {
    if (error instanceof ResetError) return { ok: false, error: error.message };
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export async function adminResetPasswordAction(email: string, token: string, password: string, confirm: string): Promise<AdminResetResult> {
  const parsed = resetEmail.safeParse(email);
  if (!parsed.success) return { ok: false, error: "Enter a valid email address." };
  if (!registrationPasswordRules.every((rule) => rule.passes(password))) {
    return { ok: false, error: "Use 8 or more characters with an uppercase letter, a number and a special character." };
  }
  if (password !== confirm) return { ok: false, error: "The passwords do not match." };
  if (await limitByClient("admin-reset-complete", { limit: 10, windowMs: 15 * MINUTES }, parsed.data)) return TOO_MANY;
  try {
    await completePasswordReset(parsed.data, token, password);
    return { ok: true };
  } catch (error) {
    if (error instanceof ResetError) return { ok: false, error: error.message };
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
