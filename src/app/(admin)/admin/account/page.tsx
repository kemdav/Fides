import type { Metadata } from "next";
import { AccountScreen } from "@/components/admin/account-screen";
import { recoveryCodesLeft, secondStepEnabled } from "@/features/admin-account/service";
import { requireAdminPortal } from "@/lib/admin/access";

export const metadata: Metadata = {
  title: "Your account",
};

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ recovered?: string }> }) {
  const admin = await requireAdminPortal();
  const { recovered } = await searchParams;
  const [secondStep, recoveryLeft] = await Promise.all([secondStepEnabled(), recoveryCodesLeft(admin.id)]);
  return <AccountScreen name={admin.displayName} email={admin.email} secondStep={secondStep} recoveryLeft={recoveryLeft} recovered={recovered === "1" && !secondStep} />;
}
