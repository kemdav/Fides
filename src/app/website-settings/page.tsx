import { WebsiteSettingsEditor } from "@/components/merchant/website-settings/website-settings-editor";
import type { Metadata } from "next";
import { DEFAULT_BRAND_COLORS } from "@/lib/brand-colors";
import { TenantBranding } from "@/providers/tenant-branding";

export const metadata: Metadata = {
  title: "Website settings · Merchant workspace · Fides",
  description:
    "Merchant website settings, domain management, 60-30-10 color palette, SEO preview, and publishing.",
};

export default function WebsiteSettingsPreviewPage() {
  return (
    <TenantBranding publishedColors={DEFAULT_BRAND_COLORS}>
      <WebsiteSettingsEditor />
    </TenantBranding>
  );
}
