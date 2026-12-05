import type { Metadata } from "next";
import type { JSX } from "react";
import { WebsitePreviewTab } from "@/components/merchant/website-settings/website-preview-tab";
import { STOREFRONT_GOOGLE_FONTS_HREF } from "@/lib/brand-colors";

export const metadata: Metadata = {
  title: "Website preview",
  robots: { index: false, follow: false },
};

export default function WebsitePreviewPage(): JSX.Element {
  return (
    <>
      <link rel="stylesheet" href={STOREFRONT_GOOGLE_FONTS_HREF} />
      <WebsitePreviewTab />
    </>
  );
}
