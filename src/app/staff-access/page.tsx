import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/auth-ui";
import { CustomerAuthShell } from "@/components/customer/auth/customer-auth-shell";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { tenantColorStyle } from "@/lib/brand-colors";
import { isWorkspaceSlug, tenantLoginPath } from "@/lib/tenant/login-path";
import { staffRoleLabels } from "@/lib/merchant/staff-profile";
import { getStaffInvitation } from "@/lib/merchant/staff-invitations";
import { StaffAccessForm } from "./staff-access-form";
import { workspaceRole } from "@/lib/merchant/workspace-roles";

export const metadata: Metadata = {
  title: "Staff access",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

function formatInvitationExpiration(value: string, timezone: string | null) {
  const date = new Date(value);
  const timeZone = timezone?.trim().split(/\s+/, 1)[0] || "Asia/Manila";
  try {
    return new Intl.DateTimeFormat("en-PH", { dateStyle: "long", timeZone }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-PH", { dateStyle: "long", timeZone: "Asia/Manila" }).format(date);
  }
}

export default async function StaffAccessPage({ searchParams }: {
  searchParams: Promise<{ invite?: string | string[]; workspace?: string | string[]; verifyEmail?: string | string[] }>;
}) {
  const params = await searchParams;
  const token = typeof params.invite === "string" ? params.invite : "";
  const workspace = typeof params.workspace === "string" ? params.workspace : "";
  const verifyEmail = !token && typeof params.verifyEmail === "string" && /^[A-Za-z0-9_-]{43}$/.test(params.verifyEmail)
    ? params.verifyEmail : undefined;
  if (verifyEmail) redirect(`/staff-email-change?token=${verifyEmail}`);
  if (params.invite === undefined && isWorkspaceSlug(workspace)) redirect(tenantLoginPath(workspace));
  const invitation = token ? await getStaffInvitation(token).catch(() => null) : null;
  const invalidInvitation = params.invite !== undefined && !invitation;

  if (invalidInvitation) {
    return (
      <CustomerAuthShell businessName="Fides" homeHref="/">
        <AuthCard plain className="max-w-md gap-5" headerClassName="items-center gap-2 text-center"
          title="This invitation link is unavailable"
          description="The link may have expired, been cancelled, or already been used.">
          <p className="text-center text-sm leading-relaxed text-subtle">
            If you’ve already accepted, sign in to your workspace. Otherwise, ask your workspace admin to send a new invitation.
          </p>
        </AuthCard>
      </CustomerAuthShell>
    );
  }

  if (!invitation) {
    return (
      <main className="grid min-h-dvh place-items-center bg-powder px-4 py-8 text-ink">
        <section className="w-full max-w-md space-y-5 rounded-2xl border border-line bg-white p-6 shadow-lg">
          <header className="space-y-2">
            <h1 className="font-display text-3xl">Find your workspace</h1>
            <p className="text-sm text-muted">Enter the workspace slug from your invitation or ask your workspace admin.</p>
          </header>
          <form action="/staff-access" method="get" className="space-y-3">
            <label htmlFor="workspace-slug" className="block text-sm font-semibold">Workspace slug</label>
            <input id="workspace-slug" name="workspace" type="text" autoComplete="off" autoCapitalize="none"
              maxLength={80} pattern={"[a-z0-9\\-]+"} placeholder="bella-vita" required className={inputClasses()} />
            <Button variant="brand" size="form" type="submit" className="w-full">Continue to sign in</Button>
          </form>
        </section>
      </main>
    );
  }

  const expiration = formatInvitationExpiration(invitation.expires_at, invitation.tenants.timezone);
  const tenant = invitation.tenants;
  const theme = tenantColorStyle(tenant.brand_color, tenant.secondary_color, tenant.accent_color);

  return (
    <div style={theme}>
      <CustomerAuthShell businessName={tenant.name} homeHref={`/${tenant.slug}`}>
        <StaffAccessForm key={token} token={token} invitedEmail={invitation.email}
          staffName={invitation.full_name} roleLabel={staffRoleLabels[workspaceRole(invitation.role) ?? "staff"]}
          expiration={expiration} businessLogoUrl={tenant.logo_url} />
      </CustomerAuthShell>
    </div>
  );
}
