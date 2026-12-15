import type { Database } from "../../types/database.types.ts";

export type DbAppointmentStatus =
  Database["public"]["Enums"]["appointment_status"];
export type DbPaymentMethod = Database["public"]["Enums"]["payment_method"];
export type DbPaymentStatus = Database["public"]["Enums"]["payment_status"];
export type DbReviewStatus = Database["public"]["Enums"]["review_status"];

export type CustomerAppointmentStatusLabel =
  | "Pending approval"
  | "Confirmed"
  | "Checked in"
  | "In service"
  | "Completed"
  | "No-show"
  | "Cancelled"
  | "Declined"
  | "Expired";

export type CustomerAppointmentLineType = "service" | "package" | "addon";

export interface CustomerAppointmentLineItemDto {
  id: string;
  lineType: CustomerAppointmentLineType;
  serviceId: string | null;
  packageId: string | null;
  addonId: string | null;
  name: string;
  priceCents: number;
  durationMinutes: number;
}

export interface CustomerAppointmentHistoryDto {
  id: string;
  at: string;
  fromStatus: DbAppointmentStatus;
  toStatus: DbAppointmentStatus;
  message: string;
}

export interface CustomerAppointmentReceiptDto {
  number: string;
  method: string;
  amountCents: number;
  paidAt: string | null;
}

export interface CustomerAppointmentReviewDto {
  id: string;
  appointmentId: string;
  rating: number;
  comment: string | null;
  status: DbReviewStatus;
  createdAt: string;
}

export interface CustomerAppointmentDto {
  id: string;
  reference: string;
  tenantId: string;
  branchId: string;
  branchName: string;
  branchAddress: string | null;
  staffId: string;
  staffName: string | null;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  dbStatus: DbAppointmentStatus;
  status: CustomerAppointmentStatusLabel;
  notes: string | null;
  cancellationReason: string | null;
  cancelledAt: string | null;
  createdAt: string;
  title: string;
  primaryServiceId: string | null;
  primaryPackageId: string | null;
  lineItems: CustomerAppointmentLineItemDto[];
  totalCents: number;
  paidCents: number;
  refundedCents: number;
  remainingCents: number;
  paymentStatus: "paid" | "partial" | "unpaid" | "refunded" | "none";
  receipt: CustomerAppointmentReceiptDto | null;
  checkInCode: string;
  qrPassToken: string | null;
  updates: CustomerAppointmentHistoryDto[];
  review: CustomerAppointmentReviewDto | null;
}

export interface CustomerAppointmentRulesDto {
  timezone: string;
  bookingLeadTimeMinutes: number;
  maxAdvanceDays: number;
  cancellationWindowHours: number;
  rescheduleWindowHours: number;
  cancellationPolicyNotes: string | null;
  autoConfirm: boolean;
  closedWeekdays?: number[];
}

export interface CustomerAppointmentsPageData {
  appointments: CustomerAppointmentDto[];
  rules: CustomerAppointmentRulesDto;
}

type MaybeArray<T> = T | T[] | null | undefined;

export interface RawCustomerAppointmentLineRow {
  id: string;
  line_type: string;
  item_name: string | null;
  service_id: string | null;
  package_id: string | null;
  addon_id: string | null;
  price_cents: number;
  duration_minutes: number;
  services?: MaybeArray<{ name: string }>;
  packages?: MaybeArray<{ name: string }>;
  service_addons?: MaybeArray<{ name: string }>;
}

export interface RawCustomerAppointmentRow {
  id: string;
  tenant_id: string;
  branch_id: string;
  staff_id: string;
  starts_at: string;
  ends_at: string;
  status: DbAppointmentStatus;
  notes: string | null;
  cancellation_reason: string | null;
  cancelled_at: string | null;
  created_at: string;
  total_cents: number;
  paid_cents: number;
  branches?: MaybeArray<{ name: string; address: string | null }>;
  staff_members?: MaybeArray<{ full_name: string }>;
  appointment_services?: RawCustomerAppointmentLineRow[] | null;
  payments?: MaybeArray<{
    id: string;
    amount_cents: number;
    method: DbPaymentMethod;
    status: DbPaymentStatus;
    reference: string | null;
    reference_number: string | null;
    paid_at: string | null;
  }>;
  appointment_status_history?: MaybeArray<{
    id: string;
    from_status: DbAppointmentStatus;
    to_status: DbAppointmentStatus;
    note: string | null;
    changed_at: string;
  }>;
  qr_passes?: MaybeArray<{
    token: string;
    expires_at: string;
    used_at: string | null;
  }>;
  reviews?: MaybeArray<{
    id: string;
    rating: number;
    comment: string | null;
    status: DbReviewStatus;
    created_at: string;
  }>;
}

function unwrapSingle<T>(value: MaybeArray<T>): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function unwrapArray<T>(value: MaybeArray<T>): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

const STATUS_LABELS: Record<DbAppointmentStatus, CustomerAppointmentStatusLabel> = {
  pending_approval: "Pending approval",
  confirmed: "Confirmed",
  checked_in: "Checked in",
  in_service: "In service",
  completed: "Completed",
  no_show: "No-show",
  cancelled: "Cancelled",
  rejected: "Declined",
  expired: "Expired",
};

export function mapDbAppointmentStatusToLabel(
  status: DbAppointmentStatus
): CustomerAppointmentStatusLabel {
  return STATUS_LABELS[status];
}

const PAYMENT_METHOD_LABELS: Record<DbPaymentMethod, string> = {
  cash: "Cash",
  gcash: "GCash",
  maya: "Maya",
  bank_transfer: "Bank transfer",
  card: "Card",
  ewallet: "E-wallet",
  other: "Other",
};

export function formatPaymentMethodLabel(method: DbPaymentMethod): string {
  return PAYMENT_METHOD_LABELS[method];
}

export function resolveLineType(
  line: Pick<
    RawCustomerAppointmentLineRow,
    "line_type" | "service_id" | "package_id" | "addon_id"
  >
): CustomerAppointmentLineType {
  if (line.line_type === "package" || (!line.service_id && line.package_id)) {
    return "package";
  }
  if (line.line_type === "addon" || (!line.service_id && line.addon_id)) {
    return "addon";
  }
  return "service";
}

export function resolveLineItemName(
  line: RawCustomerAppointmentLineRow,
  lineType: CustomerAppointmentLineType
): string {
  const snapshot = line.item_name?.trim();
  if (snapshot) return snapshot;

  const serviceName = unwrapSingle(line.services)?.name?.trim();
  if (lineType === "service" && serviceName) return serviceName;

  const packageName = unwrapSingle(line.packages)?.name?.trim();
  if (lineType === "package" && packageName) return packageName;

  const addonName = unwrapSingle(line.service_addons)?.name?.trim();
  if (lineType === "addon" && addonName) return addonName;

  if (serviceName) return serviceName;
  if (packageName) return packageName;
  if (addonName) return addonName;

  switch (lineType) {
    case "package":
      return "Package";
    case "addon":
      return "Add-on";
    case "service":
      return "Service";
  }
}

export function mapAppointmentLineItem(
  line: RawCustomerAppointmentLineRow
): CustomerAppointmentLineItemDto {
  const lineType = resolveLineType(line);
  return {
    id: line.id,
    lineType,
    serviceId: line.service_id,
    packageId: line.package_id,
    addonId: line.addon_id,
    name: resolveLineItemName(line, lineType),
    priceCents: Math.max(0, line.price_cents),
    durationMinutes: Math.max(0, line.duration_minutes),
  };
}

const DEFAULT_STATUS_MESSAGES: Record<DbAppointmentStatus, string> = {
  pending_approval: "Appointment requested",
  confirmed: "Appointment confirmed",
  checked_in: "Checked in at the studio",
  in_service: "Service started",
  completed: "Visit completed",
  no_show: "Marked as no-show",
  cancelled: "Appointment cancelled",
  rejected: "Request declined",
  expired: "Request expired",
};

function buildStatusMessage(
  toStatus: DbAppointmentStatus,
  note: string | null
): string {
  const trimmed = note?.trim();
  if (trimmed) return trimmed;
  return DEFAULT_STATUS_MESSAGES[toStatus];
}

export function formatAppointmentReference(appointmentId: string): string {
  return `AP-${appointmentId.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

export function mapRawCustomerAppointment(
  row: RawCustomerAppointmentRow,
  nowMs: number = Date.now()
): CustomerAppointmentDto {
  const branch = unwrapSingle(row.branches);
  const staff = unwrapSingle(row.staff_members);
  const lineItems = (row.appointment_services ?? []).map(mapAppointmentLineItem);

  const primaryLine =
    lineItems.find((item) => item.lineType === "service") ??
    lineItems.find((item) => item.lineType === "package") ??
    lineItems[0];

  const serviceAndPackageNames = lineItems
    .filter((item) => item.lineType !== "addon")
    .map((item) => item.name);

  const title =
    serviceAndPackageNames.length > 0
      ? serviceAndPackageNames.join(" + ")
      : primaryLine?.name ?? "Appointment";

  const computedLineTotal = lineItems.reduce(
    (sum, item) => sum + item.priceCents,
    0
  );
  const totalCents =
    row.total_cents > 0 ? row.total_cents : computedLineTotal;

  const payments = unwrapArray(row.payments);
  const paidPayments = payments.filter((p) => p.status === "paid");
  const refundedPayments = payments.filter((p) => p.status === "refunded");

  const paidFromPayments = paidPayments.reduce(
    (sum, p) => sum + Math.max(0, p.amount_cents),
    0
  );
  const refundedCents = refundedPayments.reduce(
    (sum, p) => sum + Math.max(0, p.amount_cents),
    0
  );
  const paidCents =
    paidPayments.length > 0 ? paidFromPayments : Math.max(0, row.paid_cents);

  const isClosedUnpaid =
    row.status === "cancelled" ||
    row.status === "rejected" ||
    row.status === "expired" ||
    (row.status === "no_show" && paidCents === 0);

  const remainingCents = isClosedUnpaid
    ? 0
    : Math.max(0, totalCents - paidCents);

  let paymentStatus: CustomerAppointmentDto["paymentStatus"];
  if (refundedCents > 0 && paidCents === 0) {
    paymentStatus = "refunded";
  } else if (isClosedUnpaid && paidCents === 0) {
    paymentStatus = "none";
  } else if (totalCents === 0 && paidCents === 0) {
    paymentStatus =
      row.status === "cancelled" ||
      row.status === "rejected" ||
      row.status === "expired"
        ? "none"
        : "unpaid";
  } else if (paidCents >= totalCents && totalCents > 0) {
    paymentStatus = "paid";
  } else if (paidCents > 0) {
    paymentStatus = "partial";
  } else {
    paymentStatus = "unpaid";
  }

  const latestPaid = paidPayments
    .slice()
    .sort((a, b) => (b.paid_at ?? "").localeCompare(a.paid_at ?? ""))[0];

  const receipt: CustomerAppointmentReceiptDto | null = latestPaid
    ? {
        number:
          latestPaid.reference_number?.trim() ||
          latestPaid.reference?.trim() ||
          `RC-${latestPaid.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`,
        method: formatPaymentMethodLabel(latestPaid.method),
        amountCents: paidCents,
        paidAt: latestPaid.paid_at,
      }
    : null;

  const durationFromSchedule = Math.max(
    0,
    Math.round((Date.parse(row.ends_at) - Date.parse(row.starts_at)) / 60_000)
  );
  const durationFromLines = lineItems.reduce(
    (sum, item) => sum + item.durationMinutes,
    0
  );
  const durationMinutes =
    durationFromSchedule > 0 ? durationFromSchedule : durationFromLines;

  const qrPasses = unwrapArray(row.qr_passes);
  const activeQrPass = qrPasses.find(
    (pass) => !pass.used_at && Date.parse(pass.expires_at) > nowMs
  );

  const historyRows = unwrapArray(row.appointment_status_history)
    .slice()
    .sort((a, b) => a.changed_at.localeCompare(b.changed_at));

  const updates: CustomerAppointmentHistoryDto[] =
    historyRows.length > 0
      ? historyRows.map((entry) => ({
          id: entry.id,
          at: entry.changed_at,
          fromStatus: entry.from_status,
          toStatus: entry.to_status,
          message: buildStatusMessage(entry.to_status, entry.note),
        }))
      : [
          {
            id: `${row.id}-created`,
            at: row.created_at,
            fromStatus: row.status,
            toStatus: row.status,
            message: buildStatusMessage(row.status, null),
          },
        ];

  const reviewRow = unwrapSingle(row.reviews);
  const review: CustomerAppointmentReviewDto | null = reviewRow
    ? {
        id: reviewRow.id,
        appointmentId: row.id,
        rating: reviewRow.rating,
        comment: reviewRow.comment,
        status: reviewRow.status,
        createdAt: reviewRow.created_at,
      }
    : null;

  return {
    id: row.id,
    reference: formatAppointmentReference(row.id),
    tenantId: row.tenant_id,
    branchId: row.branch_id,
    branchName: branch?.name?.trim() || "Main Branch",
    branchAddress: branch?.address?.trim() || null,
    staffId: row.staff_id,
    staffName: staff?.full_name?.trim() || null,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    durationMinutes,
    dbStatus: row.status,
    status: mapDbAppointmentStatusToLabel(row.status),
    notes: row.notes?.trim() || null,
    cancellationReason: row.cancellation_reason?.trim() || null,
    cancelledAt: row.cancelled_at,
    createdAt: row.created_at,
    title,
    primaryServiceId:
      lineItems.find((item) => item.serviceId)?.serviceId ?? null,
    primaryPackageId:
      lineItems.find((item) => item.packageId)?.packageId ?? null,
    lineItems,
    totalCents,
    paidCents,
    refundedCents,
    remainingCents,
    paymentStatus,
    receipt,
    checkInCode: row.id,
    qrPassToken: activeQrPass?.token ?? null,
    updates,
    review,
  };
}
