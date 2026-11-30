import type { Metadata } from "next";
import type { ReactElement } from "react";
import { CustomerLoginView, type CustomerLoginStatus } from "@/components/customer";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

const PREVIEW_STATES: readonly CustomerLoginStatus[] = [
  "default",
  "submitting",
  "field-error",
  "invalid-credentials",
  "unverified-email",
  "verification-sent",
  "rate-limited",
];

type CustomerLoginPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ state?: string | string[] }>;
};

// ?state=<status> previews a card state while the page is front-end only (dev builds)
function previewState(value: string | string[] | undefined): CustomerLoginStatus | undefined {
  if (process.env.NODE_ENV === "production" || typeof value !== "string") return undefined;
  return PREVIEW_STATES.find((state) => state === value);
}

export default async function CustomerLoginPage({
  params,
  searchParams,
}: CustomerLoginPageProps): Promise<ReactElement> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);

  return (
    <CustomerLoginView
      slug={slug}
      initialStatus={previewState(query.state)}
    />
  );
}
