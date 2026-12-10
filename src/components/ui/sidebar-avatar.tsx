"use client";

import { useEffect, useState, type JSX } from "react";
import Image from "next/image";
import { getInitials } from "@/lib/utils";

const PHOTO_CHANGED_EVENT = "fides:account-photo-changed";

/** tells every mounted sidebar avatar to load the new photo */
export function notifyAccountPhotoChanged(): void {
  window.dispatchEvent(new Event(PHOTO_CHANGED_EVENT));
}

/** the profile photo from the account page, or the initials when there is none */
export function SidebarAvatar({ name, audience }: { name: string; audience: "merchant" | "customer" }): JSX.Element {
  const [version, setVersion] = useState(0);
  const [failedVersion, setFailedVersion] = useState<number | null>(null);

  useEffect(() => {
    const refresh = (): void => setVersion((current) => current + 1);
    window.addEventListener(PHOTO_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(PHOTO_CHANGED_EVENT, refresh);
  }, []);

  return (
    <span aria-hidden="true" className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-burnt text-sm font-semibold text-on-burnt">
      {getInitials(name)}
      {failedVersion !== version && (
        <Image src={`/api/account-photo?audience=${audience}&v=${version}`} alt="" width={40} height={40} unoptimized
          className="absolute inset-0 size-full object-cover" onError={() => setFailedVersion(version)} />
      )}
    </span>
  );
}
