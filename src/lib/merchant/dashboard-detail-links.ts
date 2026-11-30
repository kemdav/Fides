const detailRoutes = {
  booking: { segment: "appointments", param: "openBooking" },
  payment: { segment: "payments", param: "openPayment" },
  inquiry: { segment: "inquiries", param: "openInquiry" },
} as const;

export type DashboardDetailKind = keyof typeof detailRoutes;

export function dashboardDetailParam(kind: DashboardDetailKind): string {
  return detailRoutes[kind].param;
}

export function dashboardDetailHref(dashboardPath: string, kind: DashboardDetailKind, id: string): string {
  const { segment, param } = detailRoutes[kind];
  const query = new URLSearchParams({ [param]: id });
  return `${dashboardPath}/${segment}?${query}`;
}

export function withoutDashboardDetail(
  pathname: string,
  searchParams: URLSearchParams,
  kind: DashboardDetailKind,
  hash = "",
): string {
  const query = new URLSearchParams(searchParams);
  query.delete(dashboardDetailParam(kind));
  const search = query.toString();
  return `${pathname}${search ? "?" + search : ""}${hash}`;
}
