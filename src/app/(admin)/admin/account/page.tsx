import type { Metadata } from "next";
import { AccountScreen } from "@/components/admin/account-screen";
import { requireAdminPortal } from "@/lib/admin/access";

export const metadata: Metadata = {
  title: "Your account",
};

export default async function AccountPage() {
  const admin = await requireAdminPortal();
  return <AccountScreen name={admin.displayName} email={admin.email} />;
}
