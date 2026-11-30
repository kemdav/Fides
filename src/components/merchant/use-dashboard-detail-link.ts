import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { dashboardDetailParam, withoutDashboardDetail } from "@/lib/merchant/dashboard-detail-links";
import type { DashboardDetailKind } from "@/lib/merchant/dashboard-detail-links";

export function useDashboardDetailLink(kind: DashboardDetailKind): {
  recordId: string | null;
  close: () => void;
} {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [closing, startClosing] = useTransition();
  const parameter = dashboardDetailParam(kind);

  return {
    recordId: closing ? null : searchParams.get(parameter),
    close: () => {
      if (!searchParams.has(parameter)) return;
      const href = withoutDashboardDetail(pathname, searchParams, kind, window.location.hash);
      startClosing(() => router.replace(href, { scroll: false }));
    },
  };
}
