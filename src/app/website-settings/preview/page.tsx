import type { Metadata } from "next";
import type { JSX } from "react";
import { EmbeddedWebsitePreview, WebsitePreviewTab } from "@/components/merchant/website-settings/website-preview-tab";
import { STOREFRONT_GOOGLE_FONTS_HREF } from "@/lib/brand-colors";

export const metadata: Metadata = {
  title: "Website preview",
  robots: { index: false, follow: false },
};

export default async function WebsitePreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ embedded?: string | string[] }>;
}): Promise<JSX.Element> {
  const { embedded } = await searchParams;
  return (
    <>
      <link rel="stylesheet" href={STOREFRONT_GOOGLE_FONTS_HREF} />
      {embedded === "1" ? <EmbeddedWebsitePreview /> : <WebsitePreviewTab />}
    </>
  );
}
