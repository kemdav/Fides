"use client";

import { useState } from "react";
import Image from "next/image";
import { Icon } from "@/components/admin/icon";
import { cn } from "@/lib/utils";

export function ServicePhoto({ src, className, sizes }: {
  src?: string | null;
  className?: string;
  sizes: string;
}): React.JSX.Element {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  return (
    <span aria-hidden="true" className={cn("relative grid shrink-0 place-items-center overflow-hidden bg-mist text-glyph", className)}>
      {src && src !== failedSrc ? (
        <Image
          src={src}
          alt=""
          fill
          sizes={sizes}
          unoptimized={src.startsWith("blob:") || src.startsWith("data:")}
          className="object-cover"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <Icon name="gallery" className="size-6" />
      )}
    </span>
  );
}
