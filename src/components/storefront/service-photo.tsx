"use client";

import { useState } from "react";
import Image from "next/image";
import { Icon } from "@/components/admin/icon";
import { cn } from "@/lib/utils";

export function ServicePhoto({ src, fallbackSrc, className, sizes }: {
  src?: string | null;
  fallbackSrc?: string | null;
  className?: string;
  sizes: string;
}): React.JSX.Element {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imageSrc =
    src && src !== failedSrc
      ? src
      : fallbackSrc && fallbackSrc !== failedSrc
        ? fallbackSrc
        : null;
  return (
    <span aria-hidden="true" className={cn("relative grid shrink-0 place-items-center overflow-hidden bg-mist text-glyph", className)}>
      {imageSrc ? (
        <Image
          src={imageSrc}
          alt=""
          fill
          sizes={sizes}
          unoptimized={imageSrc.startsWith("blob:") || imageSrc.startsWith("data:")}
          className="object-cover"
          onError={() => setFailedSrc(imageSrc)}
        />
      ) : (
        <Icon name="gallery" className="size-6" />
      )}
    </span>
  );
}
