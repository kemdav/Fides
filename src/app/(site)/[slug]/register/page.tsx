import type { Metadata } from "next";
import type { ReactElement } from "react";
import { CustomerRegisterView } from "@/components/customer";

export const metadata: Metadata = {
  title: "Create your account",
  robots: { index: false, follow: false },
};

type CustomerRegisterPageProps = {
  params: Promise<{ slug: string }>;
};

export default async function CustomerRegisterPage({
  params,
}: CustomerRegisterPageProps): Promise<ReactElement> {
  const { slug } = await params;
  return <CustomerRegisterView slug={slug} />;
}
