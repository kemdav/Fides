"use client";

import dynamic from "next/dynamic";
import { PageLoading } from "@/components/ui/page-loading";

// render the editor controls after hydration so browser autofill can decorate them safely
export const WebsiteSettingsEditor = dynamic(
  () => import("./website-settings-view").then((module) => module.WebsiteSettingsView),
  {
    ssr: false,
    loading: () => <PageLoading label="Loading website settings…" />,
  },
);
