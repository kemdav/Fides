"use client";

import Image from "next/image";
import { useId } from "react";
import { useOptionalTenant } from "@/providers/tenant-provider";
import { Modal } from "./modal";
import { PageLoading } from "./page-loading";

export function MascotLoadingDialog({
  label = "Please wait…",
  businessLogoUrl,
}: {
  label?: string;
  businessLogoUrl?: string | null;
}) {
  const labelId = useId();
  const tenant = useOptionalTenant();

  // inside a business the wait is the same loading screen the dashboard uses
  if (tenant && !businessLogoUrl) {
    return (
      <Modal
        open
        unstyled
        labelledBy={labelId}
        onClose={() => {}}
        className="fixed inset-0 m-0 h-dvh w-dvw max-h-none max-w-none overflow-hidden bg-powder p-0 open:block"
      >
        <span id={labelId} className="sr-only">{label}</span>
        <PageLoading label={label} />
      </Modal>
    );
  }

  return (
    <Modal
      open
      unstyled
      labelledBy={labelId}
      onClose={() => {}}
      className="fixed inset-0 m-0 h-dvh w-dvw max-h-none max-w-none place-items-center bg-transparent p-4 open:grid"
    >
      <div role="status" className="flex w-full max-w-xs flex-col items-center gap-4 rounded-2xl border border-line bg-white px-6 py-7 text-center shadow-xl">
        {businessLogoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={businessLogoUrl} alt="" className="size-20 rounded-2xl bg-white object-contain" />
        ) : (
          <Image src="/images/landing/fox-hero.svg" alt="" width={128} height={131} loading="eager" className="float-slow h-auto w-32" />
        )}
        <span id={labelId} className="text-base font-semibold text-ink">{label}</span>
        <span aria-hidden="true" className="flex gap-1.5 text-burnt">
          <span className="size-1.5 rounded-full bg-current motion-safe:animate-pulse" />
          <span className="size-1.5 rounded-full bg-current motion-safe:animate-pulse motion-safe:[animation-delay:150ms]" />
          <span className="size-1.5 rounded-full bg-current motion-safe:animate-pulse motion-safe:[animation-delay:300ms]" />
        </span>
      </div>
    </Modal>
  );
}
