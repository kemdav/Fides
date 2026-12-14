import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "./icon";
import { interactiveRing } from "./primitives";

type MetricCardProps = {
  label: string;
  value: ReactNode;
  caption: string;
  /** Adds the shared arrow after the caption, for cards that link somewhere. */
  captionArrow?: boolean;
  /** Optional: some pages (outside the admin portal) show cards without an icon. */
  icon?: IconName;
  progress?: number;
  featured?: boolean;
  badge?: ReactNode;
  miniChart?: boolean;
  href?: string;
  onClick?: () => void;
  pressed?: boolean;
  iconWeight?: "regular" | "bold" | "fill";
  valuePrefix?: string;
  valueSuffix?: string;
  /** a second, smaller line under the value, such as the time under a date */
  valueDetail?: string;
  largeValue?: boolean;
  compact?: boolean;
  stackOnMobile?: boolean;
};

function CaptionWithArrow({ caption, arrow }: { caption: string; arrow?: boolean }) {
  if (!arrow) return caption;
  const trimmed = caption.trimEnd();
  const lastSpace = trimmed.lastIndexOf(" ");
  const lead = lastSpace >= 0 ? trimmed.slice(0, lastSpace + 1) : "";
  const tail = lastSpace >= 0 ? trimmed.slice(lastSpace + 1) : trimmed;
  return (
    <>
      {lead}
      <span className="whitespace-nowrap">
        {tail}
        <Icon name="arrow-right" weight="medium" className="ml-1 inline size-4 align-text-bottom" />
      </span>
    </>
  );
}

export function MetricCard({
  label,
  value,
  caption,
  captionArrow,
  icon,
  progress,
  featured,
  badge,
  miniChart,
  href,
  onClick,
  pressed,
  iconWeight,
  valuePrefix,
  valueSuffix,
  valueDetail,
  largeValue = false,
  compact = false,
  stackOnMobile = false,
}: MetricCardProps) {
  const useLargeValue = typeof value === "number" || largeValue;
  const className = cn(
    "flex min-w-0 flex-col gap-2 overflow-hidden rounded-[10px] p-3 text-left shadow-card-sm sm:gap-3 sm:px-6",
    compact
      ? "sm:min-h-40 sm:py-5 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1 max-sm:p-4"
      : "sm:min-h-[184px] sm:py-6",
    stackOnMobile && "max-sm:px-3",
    featured ? "bg-burnt text-main" : "bg-white text-ink",
    (href || onClick) && interactiveRing,
  );

  const content = (
    <>
      <div className={cn("flex min-h-5 items-start gap-2", stackOnMobile && "max-sm:col-span-2")}>
        {icon ? (
          <Icon
            name={icon}
            weight={iconWeight ?? (featured ? "fill" : "regular")}
            className={cn(
              "size-5 shrink-0",
              featured ? "text-main" : "text-glyph",
            )}
          />
        ) : null}
        <p className="min-w-0 break-words text-sm font-semibold leading-5">
          {label}
        </p>
      </div>
      <div
        className={cn(
          "flex min-w-0 flex-wrap items-center gap-2 sm:flex-nowrap",
          useLargeValue && !valueDetail ? "min-h-8 sm:h-9" : "min-h-9",
          stackOnMobile && "max-sm:col-span-2",
        )}
      >
        <p
          className={cn(
            "min-w-0 wrap-anywhere font-semibold",
            // with a detail line the card is exactly two lines, so neither may wrap
            valueDetail && "whitespace-nowrap",
            useLargeValue
              ? "text-xl leading-7 sm:text-[32px] sm:leading-9"
              : "text-xl leading-7 sm:text-2xl 2xl:text-[28px]",
          )}
        >
          {valuePrefix}
          {typeof value === "number" ? value.toLocaleString() : value}
          {valueSuffix}
          {valueDetail ? <span className="block text-base leading-6">{valueDetail}</span> : null}
        </p>
        {badge}
      </div>
      {miniChart ? (
        <div className={cn("mt-auto flex items-center gap-2 sm:min-h-10 sm:gap-5", compact && "max-sm:col-span-2")}>
          <div
            className="hidden h-8 shrink-0 items-end gap-1 sm:flex sm:h-10 sm:gap-1.5"
            aria-hidden
          >
            {[
              "h-3 sm:h-4",
              "h-5 sm:h-6",
              "h-6 sm:h-8",
              "h-5 sm:h-6",
              "h-8 sm:h-10",
              "h-6 sm:h-8",
              "h-5 sm:h-6",
            ].map((height, index) => (
              <span
                key={`${height}-${index}`}
                className={`w-1.5 rounded-[3px] sm:w-2 ${height} ${index === 4 ? "bg-burnt" : "bg-sky"}`}
              />
            ))}
          </div>
          <p
            className={cn(
              "min-w-0 flex-1 wrap-anywhere text-xs leading-[13px] sm:text-[13px] sm:leading-[14px]",
              featured ? "text-main" : "text-muted",
            )}
          >
            <CaptionWithArrow caption={caption} arrow={captionArrow} />
          </p>
        </div>
      ) : (
        <>
          <p
            className={cn(
              "wrap-anywhere text-[13px] leading-[18px]",
              compact && "max-sm:col-span-2",
              featured ? "text-main" : "text-muted",
            )}
          >
            <CaptionWithArrow caption={caption} arrow={captionArrow} />
          </p>
          {progress !== undefined && (
            <div
              className={cn(
                "mt-auto flex h-[5px] overflow-hidden rounded-[3px] max-sm:hidden",
                featured ? "bg-main/20" : "bg-mist",
              )}
              aria-hidden
            >
              <div
                className={cn(
                  "h-[5px] rounded-[3px]",
                  featured ? "bg-main" : "bg-burnt",
                )}
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </>
      )}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={className}>
        {content}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={pressed}
        className={cn(className, pressed && "ring-burnt")}
      >
        {content}
      </button>
    );
  }
  return <div className={className}>{content}</div>;
}

export function OverdueBadge({ count }: { count: number }) {
  return (
    <span className="flex gap-1 rounded-md bg-warn-bg px-1.5 py-[3px] text-[13px] leading-4 text-body">
      <span>{count}</span>
      <span>overdue</span>
    </span>
  );
}
