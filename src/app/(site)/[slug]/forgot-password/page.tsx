import type { Metadata } from "next";
import type { ReactElement } from "react";
import { CustomerForgotPasswordView } from "@/components/customer";

export const metadata: Metadata = {
  title: "Reset your password",
  robots: { index: false, follow: false },
};

type CustomerForgotPasswordPageProps = {
  params: Promise<{ slug: string }>;
};

export default async function CustomerForgotPasswordPage({
  params,
}: CustomerForgotPasswordPageProps): Promise<ReactElement> {
  const { slug } = await params;
  return <CustomerForgotPasswordView slug={slug} />;
}
