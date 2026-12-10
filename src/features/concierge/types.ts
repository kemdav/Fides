import type { BookingConflictCode } from "../../lib/booking/dtos.ts";

export type ConciergeServiceView = {
  id: string;
  name: string;
  category: string;
  description: string | null;
  durationMinutes: number;
  duration: string;
  priceCents: number;
  price: string;
  bookHref: string;
};

export type ConciergeStaffView = {
  id: string;
  fullName: string;
  title: string | null;
};

export type ConciergeBranchView = {
  id: string;
  name: string;
};

export type ConciergeBusinessView = {
  slug: string;
  name: string;
  about: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  hours: {
    monFri: string | null;
    sat: string | null;
    sun: string | null;
  };
  showHours: boolean;
  timezone: string;
  contactHref: string;
  autoConfirm: boolean;
  cancellationPolicyNotes: string | null;
};

export type ConciergeContactPrefillView = {
  name: string;
  email: string;
  phone: string;
};

export type ConciergeDraftSnapshot = {
  serviceId: string;
  staffId?: string;
  branchId?: string;
  dateKey: string;
  startsAt: string;
};

export type ConciergeDraftStateView = {
  serviceId?: string;
  staffId?: string;
  branchId?: string;
  dateKey?: string;
  startsAt?: string;
  previous?: ConciergeDraftSnapshot;
};

export type ConciergeOptionView =
  | { kind: "reply"; id: string; label: string; detail?: string }
  | { kind: "link"; id: string; label: string; href: string; external?: boolean };

export type ConciergeBookingDraftView = {
  service: ConciergeServiceView;
  dateKey: string;
  dateLabel: string;
  startsAt: string;
  endsAt: string;
  time: string;
  staffId: string | null;
  staffName: string;
  branchId: string | null;
  branchName: string | null;
  totalDurationMinutes: number;
  totalPriceCents: number;
  totalPrice: string;
  timezone: string;
};

export type ConciergeMessageView = {
  role: "assistant";
  text: string;
  options?: ConciergeOptionView[];
  draft?: ConciergeBookingDraftView;
};

export type ConciergeContextView = {
  enabled: boolean;
  canBookOnline: boolean;
  business: ConciergeBusinessView;
  services: ConciergeServiceView[];
  staff: ConciergeStaffView[];
  branches: ConciergeBranchView[];
  greeting: ConciergeMessageView;
  signedInContact: ConciergeContactPrefillView | null;
};

export type ConciergeTurnSource = "deterministic" | "ai" | "fallback";

export type ConciergeTurnResultView = {
  source: ConciergeTurnSource;
  message: ConciergeMessageView;
  draft: ConciergeDraftStateView;
  review?: ConciergeBookingDraftView;
};

export type ConciergeBookingPreviewView =
  | {
      ready: true;
      summary: ConciergeBookingDraftView;
      autoConfirm: boolean;
      cancellationPolicyNotes: string | null;
      requiresContactFields: {
        name: boolean;
        email: boolean;
        phone: boolean;
      };
    }
  | {
      ready: false;
      reasonCode: BookingConflictCode | "BOOKING_PAUSED";
      message: string;
      alternatives: ConciergeOptionView[];
    };

export type ConciergeBookingConfirmationView = {
  appointmentId: string;
  reference: string;
  status: "confirmed" | "pending_approval";
  serviceName: string;
  startsAt: string;
  endsAt: string;
  dateLabel: string;
  timeLabel: string;
  timezone: string;
  assignedStaffId: string;
  assignedStaffName: string;
  totalDurationMinutes: number;
  totalPriceCents: number;
  totalPrice: string;
  autoConfirmed: boolean;
  checkInCode: string | null;
};
